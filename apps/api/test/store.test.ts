import { createHash, createHmac } from 'node:crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { openDatabase } from '../src/db/database';
import { InMemoryLeadsRepository } from '../src/repositories/leadsRepository';
import { hashPassword, signSession, verifySession } from '../src/services/auth';
import { integritySignature, verifyWebhookSignature } from '../src/services/bold';
import { groupByBrand } from '../src/services/ordersPdf';

const ADMIN = { email: 'admin@bryball.co', passwordHash: hashPassword('clave-super-segura'), secret: 's'.repeat(40) };
const BOLD = { apiKey: 'identity-key', secretKey: 'secret-key' };
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082', 'hex');

let voucher: { status: string; transactionId?: string } | null = null;
const mails: { to: string; text: string }[] = [];

function makeApp(opts: { withBold?: boolean } = {}) {
  return createApp({
    db: openDatabase(':memory:'),
    leads: new InMemoryLeadsRepository(),
    corsOrigins: ['*'],
    defaultTrm: 4000,
    whatsappNumber: '573203607478',
    publicUrl: 'https://bryball.test',
    uploadsDir: '/tmp/bryball-test-uploads',
    admin: ADMIN,
    bold: opts.withBold === false ? null : BOLD,
    fetchVoucher: async () => voucher,
    sessionSecret: 'k'.repeat(40),
    sendMail: async (m) => {
      mails.push(m);
    },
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

const customer = { name: 'Laura Gómez', email: 'laura@example.com', phone: '3001234567', department: 'Meta', city: 'Villavicencio', address: 'Calle 1 # 2-3' };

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

describe('usuarios del panel', () => {
  const H = { 'X-BryBall-Admin': '1' };

  it('el administrador cambia su correo y su contraseña; la sesión vieja se cierra', async () => {
    const app = makeApp();
    const a = request.agent(app);
    await a.post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-super-segura' });
    const other = request.agent(app);
    await other.post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-super-segura' });

    expect((await a.get('/api/admin/me')).body).toMatchObject({ email: ADMIN.email, role: 'owner' });
    expect((await a.put('/api/admin/me/email').set(H).send({ email: 'nuevo@bryball.co', currentPassword: 'mala' })).status).toBe(400);
    expect((await a.put('/api/admin/me/email').set(H).send({ email: 'nuevo@bryball.co', currentPassword: 'clave-super-segura' })).body.email).toBe('nuevo@bryball.co');

    expect((await a.put('/api/admin/me/password').set(H).send({ currentPassword: 'clave-super-segura', newPassword: 'corta' })).status).toBe(400);
    expect((await a.put('/api/admin/me/password').set(H).send({ currentPassword: 'clave-super-segura', newPassword: 'otra-clave-segura' })).status).toBe(200);
    // Esta sesión sigue abierta; la del otro navegador se cierra
    expect((await a.get('/api/admin/me')).status).toBe(200);
    expect((await other.get('/api/admin/me')).status).toBe(401);
    expect((await request(app).post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-super-segura' })).status).toBe(401);
    expect((await request(app).post('/api/admin/login').send({ email: 'nuevo@bryball.co', password: 'otra-clave-segura' })).status).toBe(200);
  });

  it('el administrador crea trabajadores; ellos no ven Usuarios ni cambian Ajustes', async () => {
    const app = makeApp();
    const owner = request.agent(app);
    await owner.post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-super-segura' });
    const created = await owner.post('/api/admin/users').set(H).send({ name: 'Juan', email: 'juan@bryball.co', password: 'clave-de-juan-1' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ role: 'staff', active: true });
    expect(created.body.passwordHash).toBeUndefined();
    expect((await owner.post('/api/admin/users').set(H).send({ name: 'Otro', email: 'JUAN@bryball.co', password: 'clave-de-juan-1' })).status).toBe(409);

    const juan = request.agent(app);
    expect((await juan.post('/api/admin/login').send({ email: 'juan@bryball.co', password: 'clave-de-juan-1' })).status).toBe(200);
    expect((await juan.get('/api/admin/products')).status).toBe(200);
    expect((await juan.get('/api/admin/users')).status).toBe(403);
    expect((await juan.put('/api/admin/settings').set(H).send({ trm: 4100 })).status).toBe(403);
    expect((await owner.get('/api/admin/users')).body).toHaveLength(2);

    // Desactivarlo le cierra la sesión y ya no puede entrar
    await owner.put(`/api/admin/users/${created.body.id}`).set(H).send({ name: 'Juan', role: 'staff', active: false });
    expect((await juan.get('/api/admin/products')).status).toBe(401);
    expect((await request(app).post('/api/admin/login').send({ email: 'juan@bryball.co', password: 'clave-de-juan-1' })).status).toBe(401);

    // El administrador no puede quitarse el acceso ni borrarse
    const meId = (await owner.get('/api/admin/me')).body.id;
    expect((await owner.put(`/api/admin/users/${meId}`).set(H).send({ name: 'Yo', role: 'staff', active: true })).status).toBe(400);
    expect((await owner.delete(`/api/admin/users/${meId}`).set(H)).status).toBe(400);
    expect((await owner.delete(`/api/admin/users/${created.body.id}`).set(H)).status).toBe(204);
  });
});

describe('recuperar contraseña del panel', () => {
  it('envía un enlace que vence, sirve una sola vez y cierra las sesiones abiertas', async () => {
    mails.length = 0;
    const app = makeApp();
    const open = request.agent(app);
    await open.post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-super-segura' });

    // Correo que no existe: misma respuesta y no se envía nada
    const none = await request(app).post('/api/admin/forgot').send({ email: 'nadie@bryball.co' });
    expect(none.status).toBe(200);
    expect(mails).toHaveLength(0);

    const res = await request(app).post('/api/admin/forgot').send({ email: ADMIN.email.toUpperCase() });
    expect(res.body.message).toBe(none.body.message);
    expect(mails).toHaveLength(1);
    expect(mails[0]!.to).toBe(ADMIN.email);
    const token = /token=([\w-]+)/.exec(mails[0]!.text)![1]!;
    expect(mails[0]!.text).toContain('https://bryball.test/admin/restablecer?token=');

    expect((await request(app).get(`/api/admin/reset/${token}`)).body.email).toBe(ADMIN.email);
    expect((await request(app).get('/api/admin/users').set('Cookie', await login(app))).body[0].resetRequested).toBe(true);
    expect((await request(app).post('/api/admin/reset').send({ token, password: 'corta' })).status).toBe(400);
    expect((await request(app).post('/api/admin/reset').send({ token, password: 'clave-recuperada-1' })).status).toBe(200);
    // El enlace ya se usó, la sesión vieja se cerró y la clave anterior ya no sirve
    expect((await request(app).post('/api/admin/reset').send({ token, password: 'otra-clave-mas-1' })).status).toBe(400);
    expect((await open.get('/api/admin/me')).status).toBe(401);
    expect((await request(app).post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-super-segura' })).status).toBe(401);
    expect((await request(app).post('/api/admin/login').send({ email: ADMIN.email, password: 'clave-recuperada-1' })).status).toBe(200);
    expect((await request(app).post('/api/admin/reset').send({ token: 'x'.repeat(43), password: 'clave-recuperada-1' })).status).toBe(400);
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

    // El navegador no puede guardar el listado: al ocultar un producto deja de verse enseguida
    expect(list.headers['cache-control']).toBe('no-cache');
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

  it('administra categorías por tipo de producto y filtra la tienda por ellas', async () => {
    const H = { Cookie: cookie, 'X-BryBall-Admin': '1' };
    const seeded = (await request(app).get('/api/categories')).body as { id: number; type: string; name: string }[];
    expect(seeded.filter((c) => c.type === 'hombre').map((c) => c.name)).toContain('Jean');

    const jean = seeded.find((c) => c.name === 'Jean')!;
    const hoodie = seeded.find((c) => c.name === 'Hoodie')!;
    const vestido = await request(app).post('/api/admin/categories').set(H).send({ type: 'mujer', name: 'Vestido' });
    expect(vestido.status).toBe(201);
    expect((await request(app).post('/api/admin/categories').set(H).send({ type: 'mujer', name: 'vestido' })).status).toBe(409);
    expect((await request(app).post('/api/admin/categories').send({ type: 'mujer', name: 'Falda' })).status).toBe(401);

    const send = (body: object) => request(app).post('/api/admin/products').set(H).send({ ...product, ...body });
    expect((await send({ name: 'Jean 501', category: 'hombre', subcategoryId: jean.id })).body.subcategory).toBe('Jean');
    await send({ name: 'Hoodie negro', category: 'hombre', subcategoryId: hoodie.id });
    await send({ name: 'Vestido rojo', category: 'mujer', subcategoryId: vestido.body.id });
    await send({ name: 'Blusa', category: 'mujer' });
    // Una categoría de Hombre no se puede poner en un producto de Mujer
    expect((await send({ name: 'Mal', category: 'mujer', subcategoryId: jean.id })).status).toBe(400);

    const names = async (qs: string) => ((await request(app).get(`/api/products?${qs}`)).body.items as { name: string }[]).map((p) => p.name).sort();
    expect(await names(`category=hombre&sub=${jean.id}`)).toEqual(['Jean 501']);
    // Hombre filtrado por Jean + Mujer completa
    expect(await names(`category=hombre,mujer&sub=${jean.id}`)).toEqual(['Blusa', 'Jean 501', 'Vestido rojo']);
    expect(await names(`sub=${jean.id},${vestido.body.id}`)).toEqual(['Jean 501', 'Vestido rojo']);

    const renamed = await request(app).put(`/api/admin/categories/${jean.id}`).set(H).send({ name: 'Jeans' });
    expect(renamed.body.name).toBe('Jeans');
    expect(renamed.body.productCount).toBe(1);
    expect((await request(app).delete(`/api/admin/categories/${jean.id}`).set(H)).status).toBe(204);
    // El producto sigue publicado, solo queda sin categoría
    const jeanProduct = (await request(app).get('/api/products?category=hombre')).body.items.find((p: { name: string }) => p.name === 'Jean 501');
    expect(jeanProduct.subcategoryId).toBeNull();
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
  let buyer: ReturnType<typeof request.agent>;
  beforeEach(async () => {
    voucher = null;
    app = makeApp();
    const cookie = await login(app);
    buyer = request.agent(app);
    expect((await buyer.post('/api/account/register').send({ name: 'Laura Gómez', email: 'laura@example.com', password: 'clave-larga-1' })).status).toBe(201);
    productId = (await request(app).post('/api/admin/products').set('Cookie', cookie).set('X-BryBall-Admin', '1').send(product)).body.id;
  });

  it('calcula el total con el precio de la base de datos y firma el monto para Bold', async () => {
    const res = await buyer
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

  it('exige iniciar sesión para pagar y asocia el pedido al cliente', async () => {
    expect((await request(app).post('/api/orders').send({ items: [{ productId, size: '9', qty: 1 }], customer })).status).toBe(401);
    const created = await buyer.post('/api/orders').send({ items: [{ productId, size: '9', qty: 1 }], customer: { ...customer, email: 'otro@x.co' } });
    expect(created.status).toBe(201);
    expect(created.body.order.customer.email).toBe('laura@example.com');
    const mine = await buyer.get('/api/account/orders');
    expect(mine.body.map((o: { id: string }) => o.id)).toEqual([created.body.order.id]);
    expect(mine.body[0].customerId).toBeGreaterThan(0);
    // Otro cliente no ve los pedidos de Laura
    const other = request.agent(app);
    await other.post('/api/account/register').send({ name: 'Pedro Pérez', email: 'pedro@example.com', password: 'clave-larga-2' });
    expect((await other.get('/api/account/orders')).body).toEqual([]);
  });

  it('guarda la bolsa en la cuenta y la vacía cuando la compra queda pagada', async () => {
    const put = await buyer.put('/api/account/cart').send({ items: [{ productId, size: '9', qty: 5 }, { productId: 999, size: 'M', qty: 1 }, { productId, size: '10', qty: 1 }] });
    // Se descartan productos inexistentes y tallas agotadas, y la cantidad se ajusta al stock
    expect(put.body.items).toEqual([expect.objectContaining({ productId, size: '9', qty: 2, name: product.name, priceUSD: 180 })]);
    expect((await buyer.get('/api/account/cart')).body.items).toHaveLength(1);
    expect((await request(app).get('/api/account/cart')).status).toBe(401);

    const created = await buyer.post('/api/orders').send({ items: [{ productId, size: '9', qty: 1 }], customer });
    voucher = { status: 'APPROVED', transactionId: 'TX2' };
    await request(app).get(`/api/orders/${created.body.order.id}?t=${created.body.token}`);
    expect((await buyer.get('/api/account/cart')).body.items).toEqual([]);
  });

  it('sin pasarela configurada, el pedido queda registrado como pendiente de pago', async () => {
    const plain = makeApp({ withBold: false });
    const cookie = await login(plain);
    const pid = (await request(plain).post('/api/admin/products').set('Cookie', cookie).set('X-BryBall-Admin', '1').send(product)).body.id;
    const who = request.agent(plain);
    await who.post('/api/account/register').send({ name: 'Laura Gómez', email: 'laura@example.com', password: 'clave-larga-1' });
    const res = await who.post('/api/orders').send({ items: [{ productId: pid, size: '9', qty: 1 }], customer });
    expect(res.status).toBe(201);
    expect(res.body.payment).toBeNull();
    expect(res.body.order.status).toBe('pending');
    expect((await who.get('/api/account/orders')).body).toHaveLength(1);
  });

  it('exige un departamento de Colombia y una ciudad de ese departamento', async () => {
    const send = (c: object) => buyer.post('/api/orders').send({ items: [{ productId, size: '9', qty: 1 }], customer: { ...customer, ...c } });
    expect((await send({ department: 'Meta', city: 'Medellín' })).status).toBe(400);
    expect((await send({ department: 'Inventado', city: 'Villavicencio' })).status).toBe(400);
    expect((await send({ department: 'Bogotá D.C.', city: 'Bogotá' })).status).toBe(201);
  });

  it('rechaza tallas agotadas o cantidades mayores al stock', async () => {
    expect((await buyer.post('/api/orders').send({ items: [{ productId, size: '10', qty: 1 }], customer })).status).toBe(409);
    expect((await buyer.post('/api/orders').send({ items: [{ productId, size: '9', qty: 3 }], customer })).status).toBe(409);
  });

  it('el pedido solo se ve con su token y confirma el pago consultando a Bold', async () => {
    const created = await buyer.post('/api/orders').send({ items: [{ productId, size: '9', qty: 1 }], customer });
    const { id } = created.body.order;
    expect((await request(app).get(`/api/orders/${id}?t=otro`)).status).toBe(404);
    voucher = { status: 'APPROVED', transactionId: 'TX1' };
    const got = await request(app).get(`/api/orders/${id}?t=${created.body.token}`);
    expect(got.body.status).toBe('paid');
    const p = await request(app).get('/api/products/jordan-air-jordan-1-retro-high');
    expect(p.body.sizes[0].stock).toBe(1);
  });

  it('webhook: verifica la firma, aplica el pago una sola vez y descuenta stock', async () => {
    const created = await buyer.post('/api/orders').send({ items: [{ productId, size: '9', qty: 2 }], customer });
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

describe('cuentas de clientes', () => {
  it('registro, inicio y cierre de sesión, y perfil', async () => {
    const app = makeApp();
    const a = request.agent(app);
    const reg = await a.post('/api/account/register').send({ name: 'Ana Ruiz', email: 'ANA@Example.com', password: 'clave-larga-1', phone: '3001234567' });
    expect(reg.status).toBe(201);
    expect(reg.body.email).toBe('ana@example.com');
    expect(reg.body.passwordHash).toBeUndefined();
    expect(String(reg.headers['set-cookie']![0])).toMatch(/bb_cliente=.+HttpOnly; SameSite=Lax/);
    expect((await request(app).post('/api/account/register').send({ name: 'Ana Dos', email: 'ana@example.com', password: 'otra-clave-1' })).status).toBe(409);
    expect((await request(app).post('/api/account/register').send({ name: 'Ana', email: 'x@y.co', password: 'corta' })).status).toBe(400);

    expect((await a.get('/api/account/me')).body.name).toBe('Ana Ruiz');
    const upd = await a.put('/api/account/me').send({ name: 'Ana María Ruiz', phone: '3001234567', department: 'Meta', city: 'Villavicencio', address: 'Calle 10 # 20-30', documentId: '' });
    expect(upd.body).toMatchObject({ department: 'Meta', city: 'Villavicencio' });
    // La ciudad tiene que ser del departamento elegido
    expect((await a.put('/api/account/me').send({ name: 'Ana María Ruiz', department: 'Antioquia', city: 'Villavicencio' })).status).toBe(400);
    await a.post('/api/account/logout');
    expect((await a.get('/api/account/me')).status).toBe(401);

    const b = request.agent(app);
    expect((await b.post('/api/account/login').send({ email: 'ana@example.com', password: 'mala-clave' })).status).toBe(401);
    expect((await b.post('/api/account/login').send({ email: 'nadie@example.com', password: 'mala-clave' })).status).toBe(401);
    expect((await b.post('/api/account/login').send({ email: 'Ana@example.com', password: 'clave-larga-1' })).status).toBe(200);
    expect((await b.get('/api/account/me')).body.name).toBe('Ana María Ruiz');
  });

  it('el panel lista los clientes con sus datos y sus pedidos', async () => {
    const app = makeApp();
    const a = request.agent(app);
    await a.post('/api/account/register').send({ name: 'Ana Ruiz', email: 'ana@example.com', password: 'clave-larga-1', phone: '3001234567' });
    const cookie = await login(app);
    const pid = (await request(app).post('/api/admin/products').set('Cookie', cookie).set('X-BryBall-Admin', '1').send(product)).body.id;
    await a.put('/api/account/cart').send({ items: [{ productId: pid, size: '9', qty: 1 }] });
    await a.post('/api/orders').send({ items: [{ productId: pid, size: '9', qty: 1 }], customer });

    expect((await request(app).get('/api/admin/customers')).status).toBe(401);
    const list = await request(app).get('/api/admin/customers').set('Cookie', cookie);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject({ name: 'Ana Ruiz', email: 'ana@example.com', phone: '3001234567', ordersCount: 1, paidCount: 0, cartItems: 1 });
    expect(list.body[0].passwordHash).toBeUndefined();
    const orders = await request(app).get(`/api/admin/customers/${list.body[0].id}/orders`).set('Cookie', cookie);
    expect(orders.body).toHaveLength(1);
    expect(orders.body[0].accessToken).toBeUndefined();
  });

  it('la sesión del panel no sirve como sesión de cliente', async () => {
    const app = makeApp();
    const adminCookie = (await login(app)).replace('bb_admin=', 'bb_cliente=');
    expect((await request(app).get('/api/account/me').set('Cookie', adminCookie)).status).toBe(401);
  });
});

describe('exportar pedidos', () => {
  it('agrupa las líneas por marca y descarga un PDF solo con sesión del panel', async () => {
    const app = makeApp();
    const cookie = await login(app);
    const H = { Cookie: cookie, 'X-BryBall-Admin': '1' };
    const jordan = (await request(app).post('/api/admin/products').set(H).send(product)).body.id;
    const nike = (await request(app).post('/api/admin/products').set(H).send({ ...product, name: 'Air Max', brand: 'Nike' })).body.id;
    const buyer = request.agent(app);
    await buyer.post('/api/account/register').send({ name: 'Laura Gómez', email: 'laura@example.com', password: 'clave-larga-1' });
    await buyer.post('/api/orders').send({ items: [{ productId: jordan, size: '9', qty: 1 }, { productId: nike, size: '9', qty: 2 }], customer });

    expect((await request(app).get('/api/admin/orders/export.pdf')).status).toBe(401);
    const pdf = await request(app).get('/api/admin/orders/export.pdf').set('Cookie', cookie).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.headers['content-disposition']).toMatch(/attachment; filename="pedidos-por-marca-\d{4}-\d{2}-\d{2}\.pdf"/);
    expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('un pedido con varias marcas aparece en cada marca, en orden alfabético', () => {
    const base = { accessToken: 't', stockApplied: false, customerId: 1, customer, subtotalUSD: 0, totalUSD: 0, trm: 4000, amountCOP: 0, boldTxId: null, paymentMethod: null, updatedAt: '', paidAt: null };
    const item = (brand: string, name: string) => ({ productId: 1, slug: 's', name, brand, size: 'M', qty: 1, unitUSD: 10, image: null });
    const groups = groupByBrand([
      { ...base, id: 'A', status: 'paid', createdAt: '2026-12-01T10:00:00Z', items: [item('Nike', 'Air'), item('adidas', 'Samba')] },
      { ...base, id: 'B', status: 'pending', createdAt: '2026-12-02T10:00:00Z', items: [item('NIKE', 'Dunk')] },
    ]);
    expect(groups.map((g) => g.brand)).toEqual(['adidas', 'Nike']);
    expect(groups[1]!.rows.map((r) => r.orderId)).toEqual(['B', 'A']);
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
