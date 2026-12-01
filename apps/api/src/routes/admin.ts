import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import express, { Router } from 'express';
import multer from 'multer';
import { requireAdmin, SESSION_COOKIE } from '../middleware/admin';
import { rateLimit } from '../middleware/rateLimit';
import type { CustomersRepository } from '../repositories/customersRepository';
import type { OrdersRepository, SettingsRepository } from '../repositories/ordersRepository';
import type { ProductsRepository } from '../repositories/productsRepository';
import type { SubcategoriesRepository } from '../repositories/subcategoriesRepository';
import { safeEqual, signSession, verifyPassword, type AdminAuth } from '../services/auth';
import { LoginSchema, ProductInputSchema, SettingsSchema, SubcategoryInputSchema, SubcategoryRenameSchema } from '../schemas';
import { publicOrder } from './orders';

export interface AdminDeps {
  auth: AdminAuth | null;
  products: ProductsRepository;
  subcategories: SubcategoriesRepository;
  customers: CustomersRepository;
  orders: OrdersRepository;
  settings: SettingsRepository;
  uploadsDir: string;
  secureCookies: boolean;
  trm: () => number;
}

/** Reconoce JPG, PNG y WebP por su firma binaria (no por la extensión que manda el navegador). */
function sniffImage(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}

export function adminRouter(d: AdminDeps): Router {
  const r = Router();
  const guard = requireAdmin(d.auth);
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 8 } });
  mkdirSync(d.uploadsDir, { recursive: true });

  const cookie = (value: string, maxAge: number) =>
    `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${d.secureCookies ? '; Secure' : ''}`;

  r.post('/login', rateLimit({ windowMs: 15 * 60_000, max: 10 }), express.json({ limit: '4kb' }), (req, res) => {
    if (!d.auth) {
      res.status(503).json({ error: 'admin_disabled', message: 'El panel no está configurado en el servidor.' });
      return;
    }
    const { email, password } = LoginSchema.parse(req.body);
    const ok = safeEqual(email.toLowerCase(), d.auth.email) && verifyPassword(password, d.auth.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'invalid_credentials', message: 'Correo o contraseña incorrectos.' });
      return;
    }
    res.setHeader('Set-Cookie', cookie(signSession(d.auth.email, d.auth.secret), 12 * 3600));
    res.json({ email: d.auth.email });
  });

  r.post('/logout', (_req, res) => {
    res.setHeader('Set-Cookie', cookie('', 0));
    res.json({ ok: true });
  });

  r.use(guard);
  r.get('/me', (_req, res) => res.json({ email: res.locals.admin }));

  // ── Productos ──
  r.get('/products', (_req, res) => res.json(d.products.listAll()));
  r.get('/products/:id', (req, res) => {
    const p = d.products.byId(Number(req.params.id));
    if (!p) {
      res.status(404).json({ error: 'not_found', message: 'Producto no encontrado' });
      return;
    }
    res.json(p);
  });
  r.post('/products', express.json({ limit: '64kb' }), (req, res) => {
    const input = ProductInputSchema.parse(req.body);
    d.subcategories.assertBelongs(input.subcategoryId, input.category);
    res.status(201).json(d.products.create(input));
  });
  r.put('/products/:id', express.json({ limit: '64kb' }), (req, res) => {
    const input = ProductInputSchema.parse(req.body);
    d.subcategories.assertBelongs(input.subcategoryId, input.category);
    const p = d.products.update(Number(req.params.id), input);
    if (!p) {
      res.status(404).json({ error: 'not_found', message: 'Producto no encontrado' });
      return;
    }
    res.json(p);
  });
  r.delete('/products/:id', (req, res) => {
    if (!d.products.remove(Number(req.params.id))) {
      res.status(404).json({ error: 'not_found', message: 'Producto no encontrado' });
      return;
    }
    res.status(204).end();
  });

  // ── Categorías por tipo de producto ──
  r.get('/categories', (_req, res) => res.json(d.subcategories.list()));
  r.post('/categories', express.json({ limit: '4kb' }), (req, res) => {
    const { type, name } = SubcategoryInputSchema.parse(req.body);
    res.status(201).json(d.subcategories.create(type, name));
  });
  r.put('/categories/:id', express.json({ limit: '4kb' }), (req, res) => {
    const s = d.subcategories.rename(Number(req.params.id), SubcategoryRenameSchema.parse(req.body).name);
    if (!s) {
      res.status(404).json({ error: 'not_found', message: 'Categoría no encontrada' });
      return;
    }
    res.json(s);
  });
  r.delete('/categories/:id', (req, res) => {
    if (!d.subcategories.remove(Number(req.params.id))) {
      res.status(404).json({ error: 'not_found', message: 'Categoría no encontrada' });
      return;
    }
    res.status(204).end();
  });

  // ── Fotos ──
  r.post('/uploads', upload.array('files', 8), (req, res) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) {
      res.status(400).json({ error: 'no_files', message: 'Selecciona al menos una imagen.' });
      return;
    }
    const paths: string[] = [];
    for (const f of files) {
      const ext = sniffImage(f.buffer);
      if (!ext) {
        res.status(400).json({ error: 'invalid_image', message: `"${f.originalname}" no es JPG, PNG ni WebP.` });
        return;
      }
      const name = `${randomBytes(16).toString('hex')}.${ext}`;
      writeFileSync(join(d.uploadsDir, name), f.buffer);
      paths.push(`/uploads/${name}`);
    }
    res.status(201).json({ paths });
  });

  // ── Clientes ──
  r.get('/customers', (_req, res) => res.json(d.customers.adminList()));
  r.get('/customers/:id/orders', (req, res) => {
    const id = Number(req.params.id);
    if (!d.customers.byId(id)) {
      res.status(404).json({ error: 'not_found', message: 'Cliente no encontrado' });
      return;
    }
    res.json(d.orders.byCustomer(id).map(publicOrder));
  });

  // ── Pedidos y ajustes ──
  r.get('/orders', (_req, res) => res.json(d.orders.list().map(publicOrder)));
  r.get('/settings', (_req, res) => res.json({ trm: d.trm() }));
  r.put('/settings', express.json({ limit: '4kb' }), (req, res) => {
    const { trm } = SettingsSchema.parse(req.body);
    d.settings.set('trm', String(trm));
    res.json({ trm });
  });

  return r;
}
