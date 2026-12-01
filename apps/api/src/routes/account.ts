import type { CartLine, SavedCartItem } from '@bryball/core';
import { Router } from 'express';
import { CUSTOMER_COOKIE, CUSTOMER_TTL_MS, customerId, requireCustomer } from '../middleware/customer';
import { rateLimit } from '../middleware/rateLimit';
import type { CustomersRepository } from '../repositories/customersRepository';
import type { OrdersRepository } from '../repositories/ordersRepository';
import type { ProductsRepository } from '../repositories/productsRepository';
import { hashPassword, signSession, verifyPassword } from '../services/auth';
import { CartSchema, CustomerLoginSchema, ProfileSchema, RegisterSchema } from '../schemas';
import { publicOrder } from './orders';

export interface AccountDeps {
  customers: CustomersRepository;
  products: ProductsRepository;
  orders: OrdersRepository;
  key: string;
  secureCookies: boolean;
}

// Hash de relleno: el login tarda lo mismo exista o no el correo
const DUMMY_HASH = hashPassword('bryball-no-existe');

/** Cuentas de clientes: registro, inicio de sesión, perfil, bolsa guardada y sus pedidos. */
export function accountRouter(d: AccountDeps): Router {
  const r = Router();
  const auth = requireCustomer(d.key);
  const limiter = rateLimit({ windowMs: 15 * 60_000, max: 20 });

  const setSession = (res: import('express').Response, id: number | null) => {
    const value = id ? encodeURIComponent(signSession(`c:${id}`, d.key, Date.now(), CUSTOMER_TTL_MS)) : '';
    const maxAge = id ? CUSTOMER_TTL_MS / 1000 : 0;
    res.setHeader('Set-Cookie', `${CUSTOMER_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${d.secureCookies ? '; Secure' : ''}`);
  };

  /** Solo productos publicados, tallas existentes y cantidades dentro del stock. */
  const hydrate = (lines: CartLine[]): SavedCartItem[] => {
    const catalog = d.products.byIds([...new Set(lines.map((l) => l.productId))]);
    const out: SavedCartItem[] = [];
    for (const l of lines) {
      const p = catalog.get(l.productId);
      const size = p?.sizes.find((s) => s.label === l.size);
      if (!p || !p.active || !size || size.stock <= 0) continue;
      const hit = out.find((o) => o.productId === l.productId && o.size === l.size);
      if (hit) {
        hit.qty = Math.min(size.stock, hit.qty + l.qty);
        continue;
      }
      out.push({ productId: p.id, size: l.size, qty: Math.min(size.stock, l.qty), slug: p.slug, name: p.name, brand: p.brand, priceUSD: p.priceUSD, image: p.images[0] ?? null, maxStock: size.stock });
    }
    return out;
  };

  r.post('/register', limiter, (req, res) => {
    const { name, email, phone, password } = RegisterSchema.parse(req.body);
    if (d.customers.emailTaken(email)) {
      res.status(409).json({ error: 'email_taken', message: 'Ya existe una cuenta con ese correo. Inicia sesión.' });
      return;
    }
    const account = d.customers.create({ name, email, phone, passwordHash: hashPassword(password) });
    setSession(res, account.id);
    res.status(201).json(account);
  });

  r.post('/login', limiter, (req, res) => {
    const { email, password } = CustomerLoginSchema.parse(req.body);
    const found = d.customers.credentials(email);
    const ok = verifyPassword(password, found?.passwordHash ?? DUMMY_HASH) && !!found;
    if (!ok) {
      res.status(401).json({ error: 'invalid_credentials', message: 'Correo o contraseña incorrectos.' });
      return;
    }
    setSession(res, found.account.id);
    res.json(found.account);
  });

  r.post('/logout', (_req, res) => {
    setSession(res, null);
    res.json({ ok: true });
  });

  r.get('/me', (req, res) => {
    const id = customerId(req, d.key);
    const account = id ? d.customers.byId(id) : null;
    if (!account) {
      res.status(401).json({ error: 'unauthorized', message: 'No has iniciado sesión.' });
      return;
    }
    res.json(account);
  });

  r.put('/me', auth, (req, res) => {
    res.json(d.customers.updateProfile(res.locals.customerId as number, ProfileSchema.parse(req.body)));
  });

  r.get('/cart', auth, (_req, res) => {
    res.json({ items: hydrate(d.customers.getCart(res.locals.customerId as number)) });
  });

  r.put('/cart', auth, (req, res) => {
    const items = hydrate(CartSchema.parse(req.body).items);
    d.customers.setCart(
      res.locals.customerId as number,
      items.map(({ productId, size, qty }) => ({ productId, size, qty })),
    );
    res.json({ items });
  });

  r.get('/orders', auth, (_req, res) => {
    res.json(d.orders.byCustomer(res.locals.customerId as number).map((o) => ({ ...publicOrder(o), token: o.accessToken })));
  });

  return r;
}
