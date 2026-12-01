import { createHash, createHmac } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { openDatabase } from '../src/db/database';
import { InMemoryLeadsRepository } from '../src/repositories/leadsRepository';
import { hashPassword, signSession, verifySession } from '../src/services/auth';
import { integritySignature, verifyWebhookSignature } from '../src/services/bold';

const ADMIN = { email: 'admin@bryball.co', passwordHash: hashPassword('clave-super-segura'), secret: 's'.repeat(40) };
const BOLD = { apiKey: 'identity-key', secretKey: 'secret-key' };
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082', 'hex');

let voucher: { status: string; transactionId?: string } | null = null;

function makeApp() {
  return createApp({
    db: openDatabase(':memory:'),
    leads: new InMemoryLeadsRepository(),
    corsOrigins: ['*'],
    defaultTrm: 4000,
    whatsappNumber: '573203607478',
    publicUrl: 'https://bryball.test',
    uploadsDir: '/tmp/bryball-test-uploads',
    admin: ADMIN,
    bold: BOLD,
    fetchVoucher: async () => voucher,
  });
}

const product = {
  name: 'Air Jordan 1 Retro High',
  brand: 'Jordan',
  category: 'sneakers',
  description: 'Clásico de bota alta.',
  priceUSD: 180,
  compareAtUSD: null,
  images: [],
  sizes: [
    { label: '9', stock: 2 },
    { label: '10', stock: 0 },
  ],
  colors: ['Rojo/Blanco'],
  isNew: true,
  featured: true,
  active: true,
};

async function login(app: ReturnType<typeof makeApp>) {
  const res = await request(app).post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-super-segura' });
  expect(res.status).toBe(200);
  return String(res.headers['set-cookie']![0]).split(';')[0]!;
}

const customer = { name: 'Laura Gómez', email: 'laura@example.com', phone: '3001234567', city: 'Villavicencio', address: 'Calle 1 # 2-3' };

describe('sesión de administrador', () => {
  it('firma y verifica tokens, y rechaza los alterados o vencidos', () => {
    const t = signSession('a@b.co', ADMIN.secret, 1000);
    expect(verifySession(t, ADMIN.secret, 2000)).toBe('a@b.co');
    expect(verifySession(`${t}x`, ADMIN.secret, 2000)).toBeNull();
    expect(verifySession(t, ADMIN.secret, 1000 + 13 * 3600 * 1000)).toBeNull();
  });

  it('protege el panel: sin sesión 401, credenciales malas 401, cambios sin cabecera 403', async () => {
    const app = makeApp();
    expect((await request(app).get('/api/admin/products')).status).toBe(401);
    expect((await request(app).post('/api/admin/login').send({ email: ADMIN.email, password: 'mala' })).status).toBe(401);
    const cookie = await login(app);
    expect((await request(app).post('/api/admin/products').set('Cookie', cookie).send(product)).status).toBe(403);
  });

  it('la cookie es HttpOnly y SameSite=Strict', async () => {
    const res = await request(makeApp()).post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-super-segura' });
    expect(res.headers['set-cookie']![0]).toMatch(/HttpOnly; SameSite=Strict/);
  });
});

describe('productos', () => {
  let app: ReturnType<typeof makeApp>;
  let cookie: string;
  beforeEach(async () => {
    app = makeApp();
    cookie = await login(app);
  });

  it('crea, lista, filtra y oculta inactivos', async () => {
    const created = await request(app).post('/api/admin/products').set('Cookie', cookie).set('X-BryBall-Admin', '1').send(product);
    expect(created.status).toBe(201);
    expect(created.body.slug).toBe('jordan-air-jordan-1-retro-high');

    const list = await request(app).get('/api/products?category=sneakers&size=9');
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].inStock).toBe(true);
    expect(list.body.facets.brands).toEqual(['Jordan']);
    expect((await request(app).get('/api/products?size=10')).body.items).toHaveLength(0);

    await request(app).put(`/api/admin/products/${created.body.id}`).set('Cookie', cookie).set('X-BryBall-Admin', '1').send({ ...product, active: false });
    expect((await request(app).get('/api/products')).body.items).toHaveLength(0);
    expect((await request(app).get(`/api/products/${created.body.slug}`)).status).toBe(404);
  });

  it('filtra por varias categorías a la vez', async () => {
    const send = (body: object) => request(app).post('/api/admin/products').set('Cookie', cookie).set('X-BryBall-Admin', '1').send(body);
    await send(product);
    await send({ ...product, name: 'Gorra', category: 'accesorios' });
    await send({ ...product, name: 'Perfume', category: 'belleza' });
    const two = await request(app).get('/api/products?category=sneakers,accesorios');
    expect(two.body.items.map((p: { category: string }) => p.category).sort()).toEqual(['accesorios', 'sneakers']);
    expect((await request(app).get('/api/products?category=belleza')).body.items).toHaveLength(1);
    expect((await request(app).get('/api/products?category=sneakers,inventada')).status).toBe(400);
  });

  it('valida los datos del producto', async () => {
    const res = await request(app).post('/api/admin/products').set('Cookie', cookie).set('X-BryBall-Admin', '1').send({ ...product, priceUSD: -1, sizes: [] });
    expect(res.status).toBe(400);
  });

  it('sube imágenes reales y rechaza archivos que no lo son', async () => {
    const ok = await request(app).post('/api/admin/uploads').set('Cookie', cookie).set('X-BryBall-Admin', '1').attach('files', PNG, 'foto.png');
    expect(ok.status).toBe(201);
    expect(ok.body.paths[0]).toMatch(/^\/uploads\/[a-f0-9]{32}\.png$/);
    const bad = await request(app).post('/api/admin/uploads').set('Cookie', cookie).set('X-BryBall-Admin', '1').attach('files', Buffer.from('<script>'), 'x.png');
    expect(bad.status).toBe(400);
  });
});

describe('pedidos y pagos con Bold', () => {
  let app: ReturnType<typeof makeApp>;
  let productId: number;
  beforeEach(async () => {
    voucher = null;
    app = makeApp();
    const cookie = await login(app);
    productId = (await request(app).post('/api/admin/products').set('Cookie', cookie).set('X-BryBall-Admin', '1').send(product)).body.id;
  });

  it('calcula el total con el precio de la base de datos y firma el monto para Bold', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ items: [{ productId, size: '9', qty: 2, priceUSD: 1 }], customer });
    expect(res.status).toBe(201);
    expect(res.body.order.totalUSD).toBe(360);
    expect(res.body.payment.amount).toBe(1_440_000);
    expect(res.body.payment.currency).toBe('COP');
    const expected = createHash('sha256').update(`${res.body.order.id}1440000COPsecret-key`).digest('hex');
    expect(res.body.payment.integritySignature).toBe(expected);
    expect(res.body.payment.redirectionUrl).toContain(`/pedido/${res.body.order.id}?t=`);
    expect(res.body.order.accessToken).toBeUndefined();
  });

  it('rechaza tallas agotadas o cantidades mayores al stock', async () => {
    expect((await request(app).post('/api/orders').send({ items: [{ productId, size: '10', qty: 1 }], customer })).status).toBe(409);
    expect((await request(app).post('/api/orders').send({ items: [{ productId, size: '9', qty: 3 }], customer })).status).toBe(409);
  });

  it('el pedido solo se ve con su token y confirma el pago consultando a Bold', async () => {
    const created = await request(app).post('/api/orders').send({ items: [{ productId, size: '9', qty: 1 }], customer });
    const { id } = created.body.order;
    expect((await request(app).get(`/api/orders/${id}?t=otro`)).status).toBe(404);
    voucher = { status: 'APPROVED', transactionId: 'TX1' };
    const got = await request(app).get(`/api/orders/${id}?t=${created.body.token}`);
    expect(got.body.status).toBe('paid');
    const p = await request(app).get('/api/products/jordan-air-jordan-1-retro-high');
    expect(p.body.sizes[0].stock).toBe(1);
  });

  it('webhook: verifica la firma, aplica el pago una sola vez y descuenta stock', async () => {
    const created = await request(app).post('/api/orders').send({ items: [{ productId, size: '9', qty: 2 }], customer });
    const { id } = created.body.order;
    const body = JSON.stringify({ id: 'evt-1', type: 'SALE_APPROVED', subject: 'TX9', data: { payment_id: 'TX9', payment_method: 'PSE', metadata: { reference: id } } });
    const sig = createHmac('sha256', BOLD.secretKey).update(Buffer.from(body).toString('base64')).digest('hex');

    const bad = await request(app).post('/api/payments/bold/webhook').set('Content-Type', 'application/json').set('x-bold-signature', 'deadbeef').send(body);
    expect(bad.status).toBe(401);

    for (let i = 0; i < 2; i++) {
      const ok = await request(app).post('/api/payments/bold/webhook').set('Content-Type', 'application/json').set('x-bold-signature', sig).send(body);
      expect(ok.status).toBe(200);
    }
    const order = await request(app).get(`/api/orders/${id}?t=${created.body.token}`);
    expect(order.body.status).toBe('paid');
    expect(order.body.paymentMethod).toBe('PSE');
    const p = await request(app).get('/api/products/jordan-air-jordan-1-retro-high');
    expect(p.body.sizes[0].stock).toBe(0);
    expect(p.body.inStock).toBe(false);
  });
});

describe('utilidades de Bold', () => {
  it('firma de integridad según la documentación', () => {
    expect(integritySignature('inv0334394', 0, 'COP', 'kgfq2nN0o52XqnuXZWIN2F')).toBe(
      createHash('sha256').update('inv03343940COPkgfq2nN0o52XqnuXZWIN2F').digest('hex'),
    );
  });
  it('verificación de webhook con llave vacía (pruebas)', () => {
    const raw = Buffer.from('{"a":1}');
    const sig = createHmac('sha256', '').update(raw.toString('base64')).digest('hex');
    expect(verifyWebhookSignature(raw, sig, '')).toBe(true);
    expect(verifyWebhookSignature(raw, sig, 'otra')).toBe(false);
  });
});
