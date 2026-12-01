import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import express, { Router } from 'express';
import multer from 'multer';
import { adminSubject, requireAdmin, requireOwner, SESSION_COOKIE } from '../middleware/admin';
import type { AdminUsersRepository } from '../repositories/adminUsersRepository';
import { rateLimit } from '../middleware/rateLimit';
import type { CustomersRepository } from '../repositories/customersRepository';
import type { OrdersRepository, SettingsRepository } from '../repositories/ordersRepository';
import type { ProductsRepository } from '../repositories/productsRepository';
import type { SendMail } from '../services/mailer';
import { ordersByBrandPdf } from '../services/ordersPdf';
import type { SubcategoriesRepository } from '../repositories/subcategoriesRepository';
import { hashPassword, signSession, verifyPassword } from '../services/auth';
import {
  AdminPasswordSchema,
  AdminUserCreateSchema,
  AdminUserUpdateSchema,
  ForgotSchema,
  ResetSchema,
  LoginSchema,
  MyEmailSchema,
  MyPasswordSchema,
  ProductInputSchema,
  SettingsSchema,
  SubcategoryInputSchema,
  SubcategoryRenameSchema,
} from '../schemas';
import type { AdminUser } from '@bryball/core';
import { publicOrder } from './orders';

export interface AdminDeps {
  users: AdminUsersRepository;
  /** Clave con la que se firman las sesiones del panel. */
  key: string;
  /** Envío de correos; null si no hay SMTP (el enlace queda en los registros del servidor). */
  sendMail: SendMail | null;
  publicUrl: string;
  /** Logo para el PDF de pedidos (opcional). */
  logoPath?: string | null;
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
  const guard = requireAdmin(d.users, d.key);
  // Hash de relleno: el login tarda lo mismo exista o no el correo
  const dummyHash = hashPassword('bryball-panel-no-existe');
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 8 } });
  mkdirSync(d.uploadsDir, { recursive: true });

  const cookie = (value: string, maxAge: number) =>
    `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${d.secureCookies ? '; Secure' : ''}`;

  const setSession = (res: express.Response, id: number, version: number) =>
    res.setHeader('Set-Cookie', cookie(signSession(adminSubject(id, version), d.key), 12 * 3600));
  const me = (res: express.Response) => res.locals.adminUser as AdminUser;

  r.post('/login', rateLimit({ windowMs: 15 * 60_000, max: 10 }), express.json({ limit: '4kb' }), (req, res) => {
    if (!d.users.count()) {
      res.status(503).json({ error: 'admin_disabled', message: 'El panel no está configurado en el servidor.' });
      return;
    }
    const { email, password } = LoginSchema.parse(req.body);
    const found = d.users.credentials(email);
    const ok = verifyPassword(password, found?.passwordHash ?? dummyHash) && !!found && found.user.active;
    if (!ok) {
      res.status(401).json({ error: 'invalid_credentials', message: 'Correo o contraseña incorrectos.' });
      return;
    }
    setSession(res, found.user.id, found.version);
    res.json(found.user);
  });

  // ── Recuperar contraseña ──
  // Responde lo mismo exista o no el correo, para no revelar quién tiene acceso al panel
  r.post('/forgot', rateLimit({ windowMs: 15 * 60_000, max: 5 }), express.json({ limit: '4kb' }), async (req, res) => {
    const { email } = ForgotSchema.parse(req.body);
    const found = d.users.credentials(email);
    if (found?.user.active) {
      const token = d.users.createReset(found.user.id);
      const link = `${d.publicUrl.replace(/\/$/, '')}/admin/restablecer?token=${token}`;
      const text = `Hola ${found.user.name},\n\nPara crear una contraseña nueva del panel de BryBall abre este enlace (vence en 30 minutos y sirve una sola vez):\n${link}\n\nSi no lo pediste, ignora este correo.`;
      const html = `<p>Hola ${found.user.name.replace(/[<>&"]/g, '')},</p><p>Para crear una contraseña nueva del panel de BryBall abre este enlace (vence en 30 minutos y sirve una sola vez):</p><p><a href="${link}">Crear contraseña nueva</a></p><p>Si no lo pediste, ignora este correo.</p>`;
      if (d.sendMail) {
        try {
          await d.sendMail({ to: found.user.email, subject: 'Recupera tu contraseña · Panel BryBall', text, html });
        } catch (err) {
          console.error('No se pudo enviar el correo de recuperación:', err);
        }
      } else {
        console.warn(`[recuperar contraseña] Sin SMTP configurado. Enlace para ${found.user.email}: ${link}`);
      }
    }
    res.json({ ok: true, message: 'Si el correo tiene acceso al panel, te enviamos un enlace para crear una contraseña nueva.' });
  });

  r.get('/reset/:token', (req, res) => {
    const u = d.users.resetOwner(String(req.params.token));
    if (!u) {
      res.status(400).json({ error: 'invalid_token', message: 'El enlace no es válido o ya venció. Pide uno nuevo.' });
      return;
    }
    res.json({ email: u.email });
  });

  r.post('/reset', rateLimit({ windowMs: 15 * 60_000, max: 10 }), express.json({ limit: '4kb' }), (req, res) => {
    const { token, password } = ResetSchema.parse(req.body);
    const u = d.users.consumeReset(token, hashPassword(password));
    if (!u) {
      res.status(400).json({ error: 'invalid_token', message: 'El enlace no es válido o ya venció. Pide uno nuevo.' });
      return;
    }
    res.json({ ok: true, email: u.email });
  });

  r.post('/logout', (_req, res) => {
    res.setHeader('Set-Cookie', cookie('', 0));
    res.json({ ok: true });
  });

  r.use(guard);
  r.get('/me', (_req, res) => res.json(me(res)));

  // ── Mi cuenta: cambiar correo o contraseña (pide la contraseña actual) ──
  r.put('/me/email', express.json({ limit: '4kb' }), (req, res) => {
    const { email, currentPassword } = MyEmailSchema.parse(req.body);
    const u = me(res);
    if (!verifyPassword(currentPassword, d.users.passwordHash(u.id) ?? dummyHash)) {
      res.status(400).json({ error: 'wrong_password', message: 'La contraseña actual no es correcta.' });
      return;
    }
    if (d.users.emailTaken(email, u.id)) {
      res.status(409).json({ error: 'email_taken', message: 'Ese correo ya lo usa otro usuario del panel.' });
      return;
    }
    res.json(d.users.setEmail(u.id, email));
  });
  r.put('/me/password', express.json({ limit: '4kb' }), (req, res) => {
    const { currentPassword, newPassword } = MyPasswordSchema.parse(req.body);
    const u = me(res);
    if (!verifyPassword(currentPassword, d.users.passwordHash(u.id) ?? dummyHash)) {
      res.status(400).json({ error: 'wrong_password', message: 'La contraseña actual no es correcta.' });
      return;
    }
    d.users.setPassword(u.id, hashPassword(newPassword));
    // Se cierran las demás sesiones; esta sigue abierta con un token nuevo
    setSession(res, u.id, d.users.version(u.id));
    res.json({ ok: true });
  });

  // ── Usuarios del panel (solo el administrador) ──
  r.get('/users', requireOwner, (_req, res) => {
    const pending = new Set(d.users.pendingResets());
    res.json(d.users.list().map((u) => ({ ...u, resetRequested: pending.has(u.id) })));
  });
  r.post('/users', requireOwner, express.json({ limit: '4kb' }), (req, res) => {
    const { name, email, role, password } = AdminUserCreateSchema.parse(req.body);
    if (d.users.emailTaken(email)) {
      res.status(409).json({ error: 'email_taken', message: 'Ya existe un usuario con ese correo.' });
      return;
    }
    res.status(201).json(d.users.create({ name, email, role, passwordHash: hashPassword(password) }));
  });
  r.put('/users/:id', requireOwner, express.json({ limit: '4kb' }), (req, res) => {
    const id = Number(req.params.id);
    const input = AdminUserUpdateSchema.parse(req.body);
    const cur = d.users.byId(id);
    if (!cur) {
      res.status(404).json({ error: 'not_found', message: 'Usuario no encontrado' });
      return;
    }
    if (id === me(res).id && (!input.active || input.role !== 'owner')) {
      res.status(400).json({ error: 'self', message: 'No puedes quitarte el acceso de administrador a ti mismo.' });
      return;
    }
    res.json(d.users.update(id, input));
  });
  r.put('/users/:id/password', requireOwner, express.json({ limit: '4kb' }), (req, res) => {
    const id = Number(req.params.id);
    if (!d.users.byId(id)) {
      res.status(404).json({ error: 'not_found', message: 'Usuario no encontrado' });
      return;
    }
    d.users.setPassword(id, hashPassword(AdminPasswordSchema.parse(req.body).password));
    if (id === me(res).id) setSession(res, id, d.users.version(id));
    res.json({ ok: true });
  });
  r.delete('/users/:id', requireOwner, (req, res) => {
    const id = Number(req.params.id);
    if (id === me(res).id) {
      res.status(400).json({ error: 'self', message: 'No puedes eliminar tu propio usuario.' });
      return;
    }
    if (!d.users.remove(id)) {
      res.status(404).json({ error: 'not_found', message: 'Usuario no encontrado' });
      return;
    }
    res.status(204).end();
  });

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
  r.get('/orders/export.pdf', async (_req, res) => {
    const pdf = await ordersByBrandPdf(d.orders.list(10_000), { logoPath: d.logoPath });
    const day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="pedidos-por-marca-${day}.pdf"`,
      'Cache-Control': 'no-store',
    });
    res.send(pdf);
  });
  r.get('/settings', (_req, res) => res.json({ trm: d.trm() }));
  r.put('/settings', requireOwner, express.json({ limit: '4kb' }), (req, res) => {
    const { trm } = SettingsSchema.parse(req.body);
    d.settings.set('trm', String(trm));
    res.json({ trm });
  });

  return r;
}
