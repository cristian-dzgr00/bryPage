import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { DB } from './db/database';
import { errorHandler, notFound } from './middleware/errorHandler';
import { rateLimit } from './middleware/rateLimit';
import type { LeadsRepository } from './repositories/leadsRepository';
import { OrdersRepository, SettingsRepository } from './repositories/ordersRepository';
import { CustomersRepository } from './repositories/customersRepository';
import { SubcategoriesRepository } from './repositories/subcategoriesRepository';
import { ProductsRepository } from './repositories/productsRepository';
import { adminKey } from './middleware/admin';
import type { SendMail } from './services/mailer';
import { customerKey } from './middleware/customer';
import { AdminUsersRepository } from './repositories/adminUsersRepository';
import { accountRouter } from './routes/account';
import { adminRouter } from './routes/admin';
import { configRouter } from './routes/config';
import { leadsRouter } from './routes/leads';
import { ordersRouter } from './routes/orders';
import { paymentsRouter } from './routes/payments';
import { productsRouter } from './routes/products';
import { quoteRouter } from './routes/quote';
import type { AdminAuth } from './services/auth';
import { boldVoucherFetcher, type BoldConfig, type FetchVoucher } from './services/bold';
import { OrdersService } from './services/orders';

export interface AppDeps {
  db: DB;
  leads: LeadsRepository;
  corsOrigins: string[];
  defaultTrm: number;
  whatsappNumber: string;
  publicUrl: string;
  uploadsDir: string;
  admin: AdminAuth | null;
  /** Secreto para firmar las sesiones de clientes. */
  sessionSecret: string;
  /** Envío de correos (recuperar contraseña). */
  sendMail?: SendMail | null;
  bold: BoldConfig | null;
  boldTestMode?: boolean;
  /** Permite sustituir la consulta a Bold en pruebas. */
  fetchVoucher?: FetchVoucher | null;
  secureCookies?: boolean;
  webDist?: string;
}

const BOLD = ['https://checkout.bold.co', 'https://*.bold.co'];

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const products = new ProductsRepository(deps.db);
  const subcategories = new SubcategoriesRepository(deps.db);
  const customers = new CustomersRepository(deps.db);
  const ckey = customerKey(deps.sessionSecret);
  const adminUsers = new AdminUsersRepository(deps.db);
  // La primera vez, el administrador se crea con ADMIN_EMAIL y ADMIN_PASSWORD; luego se maneja desde el panel
  if (!adminUsers.count() && deps.admin) adminUsers.create({ name: 'Administrador', email: deps.admin.email, role: 'owner', passwordHash: deps.admin.passwordHash });
  const orders = new OrdersRepository(deps.db);
  const settings = new SettingsRepository(deps.db);
  const service = new OrdersService(deps.db, products, orders);
  const trm = () => Number(settings.get('trm')) || deps.defaultTrm;

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", ...BOLD],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', ...BOLD],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', ...BOLD],
          imgSrc: ["'self'", 'data:', 'blob:', ...BOLD],
          connectSrc: ["'self'", ...BOLD],
          frameSrc: BOLD,
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'", ...BOLD],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(cors({ origin: deps.corsOrigins, credentials: true }));

  // El webhook necesita el cuerpo crudo para verificar la firma: va antes del parser JSON
  app.use('/api/payments', rateLimit({ windowMs: 60_000, max: 120 }), paymentsRouter(deps.db, deps.bold, service, !!deps.boldTestMode));
  app.use('/api/admin', adminRouter({ users: adminUsers, key: adminKey(deps.sessionSecret), sendMail: deps.sendMail ?? null, publicUrl: deps.publicUrl, logoPath: deps.webDist ? resolve(deps.webDist, 'logo.png') : null, products, subcategories, customers, orders, settings, uploadsDir: deps.uploadsDir, secureCookies: !!deps.secureCookies, trm }));

  app.use(express.json({ limit: '32kb' }));
  app.use('/uploads', express.static(resolve(deps.uploadsDir), { maxAge: '30d', immutable: true, index: false, fallthrough: false }));

  const api = express.Router();
  api.get('/health', (_req, res) => res.json({ status: 'ok' }));
  api.use('/config', configRouter(trm, { paymentsEnabled: !!deps.bold, whatsapp: deps.whatsappNumber }));
  api.use('/products', productsRouter(products));
  api.get('/categories', (_req, res) => {
    // Siempre se valida con el servidor (ETag): un producto oculto o editado deja de verse al instante
    res.set('Cache-Control', 'no-cache');
    res.json(subcategories.list());
  });
  api.use('/account', accountRouter({ customers, products, orders, key: ckey, secureCookies: !!deps.secureCookies }));
  api.use(
    '/orders',
    rateLimit({ windowMs: 60_000, max: 30 }),
    ordersRouter({
      service,
      orders,
      bold: deps.bold,
      fetchVoucher: deps.fetchVoucher === undefined ? (deps.bold ? boldVoucherFetcher(deps.bold) : null) : deps.fetchVoucher,
      publicUrl: deps.publicUrl,
      customers,
      customerKey: ckey,
      trm,
    }),
  );
  api.use('/quote', rateLimit({ windowMs: 60_000, max: 120 }), quoteRouter());
  api.use('/leads', rateLimit({ windowMs: 60_000, max: 10 }), leadsRouter(deps.leads, deps.whatsappNumber));
  api.use(notFound);
  app.use('/api', api);

  // En producción, la API también sirve el frontend compilado (SPA)
  if (deps.webDist) {
    const dist = resolve(deps.webDist);
    if (existsSync(dist)) {
      app.use(express.static(dist, { maxAge: '1h', index: false }));
      app.get(/^(?!\/api|\/uploads).*/, (_req, res) => res.sendFile(resolve(dist, 'index.html')));
    }
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
