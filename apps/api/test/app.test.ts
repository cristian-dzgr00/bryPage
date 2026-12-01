import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { openDatabase } from '../src/db/database';
import { InMemoryLeadsRepository } from '../src/repositories/leadsRepository';

const leads = new InMemoryLeadsRepository();
const app = createApp({
  db: openDatabase(':memory:'),
  leads,
  corsOrigins: ['*'],
  defaultTrm: 3300,
  whatsappNumber: '573001112233',
  publicUrl: 'https://bryball.test',
  uploadsDir: '/tmp/bryball-test-uploads',
  admin: null,
  bold: null,
    sessionSecret: 'k'.repeat(40),
});

const input = {
  productUSD: 350,
  units: 1,
  category: 'electronica',
  origin: 'US',
  weightLb: 4,
  stores: 1,
  urgent: false,
  frequent: false,
  commercial: false,
  trm: 3300,
};

describe('API', () => {
  it('GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/config expone la TRM y las reglas', async () => {
    const res = await request(app).get('/api/config');
    expect(res.body.trm).toBe(3300);
    expect(res.body.taxRules.courierMaxFOB).toBe(2000);
  });

  it('POST /api/quote calcula la cotización', async () => {
    const res = await request(app).post('/api/quote').send(input);
    expect(res.status).toBe(200);
    expect(res.body.service.total).toBe(37);
    expect(res.body.taxes.duty.code).toBe('DUTY_10');
  });

  it('POST /api/quote rechaza datos inválidos', async () => {
    const res = await request(app).post('/api/quote').send({ ...input, productUSD: -5 });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('validation_error');
  });

  it('POST /api/leads guarda la solicitud y devuelve enlace de WhatsApp con los datos', async () => {
    const res = await request(app)
      .post('/api/leads')
      .send({ name: 'Laura', productUrl: 'https://www.nike.com/t/air-jordan-1', size: '9.5 US', quantity: 1, refPrice: 180, quote: input });
    expect(res.status).toBe(201);
    expect(res.body.whatsappUrl).toContain('wa.me/573001112233');
    const text = decodeURIComponent(res.body.whatsappUrl.split('text=')[1]);
    expect(text).toContain('Talla: 9.5 US');
    expect(text).toContain('Precio de referencia: USD 180');
    expect((await leads.list()).length).toBe(1);
  });

  it('POST /api/leads exige enlace o nombre del producto y rechaza enlaces no http', async () => {
    expect((await request(app).post('/api/leads').send({ name: 'Laura' })).status).toBe(400);
    expect((await request(app).post('/api/leads').send({ name: 'Laura', productUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await request(app).post('/api/leads').send({ name: 'Laura', productName: 'Jordan 1' })).status).toBe(201);
  });

  it('envía cabeceras de seguridad', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
