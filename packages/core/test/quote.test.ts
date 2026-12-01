import { describe, expect, it } from 'vitest';
import { buildQuote, computeServiceFee, type QuoteInput } from '../src';

const base: QuoteInput = {
  productUSD: 120,
  units: 2,
  category: 'moda',
  origin: 'US',
  weightLb: 3,
  stores: 1,
  urgent: false,
  frequent: false,
  commercial: false,
  trm: 3300,
};

const q = (over: Partial<QuoteInput>) => buildQuote({ ...base, ...over });

describe('tarifa de servicio', () => {
  it('cobra USD 20 en un pedido estándar', () => {
    expect(computeServiceFee(base).total).toBe(20);
  });

  it('cobra menos en pedidos pequeños', () => {
    expect(computeServiceFee({ ...base, productUSD: 30 }).total).toBe(12);
  });

  it('cobra más en pedidos grandes (base + % del excedente)', () => {
    expect(computeServiceFee({ ...base, productUSD: 350 }).total).toBe(29);
    expect(computeServiceFee({ ...base, productUSD: 1500 }).total).toBe(83);
  });

  it('suma recargos por categoría, tiendas, unidades y urgencia', () => {
    const fee = computeServiceFee({ ...base, category: 'electronica', stores: 3, units: 7, urgent: true });
    expect(fee.total).toBe(20 + 8 + 10 + 3 + 10);
  });

  it('aplica descuento de cliente frecuente sin bajar del mínimo', () => {
    expect(computeServiceFee({ ...base, frequent: true }).total).toBe(17);
    expect(computeServiceFee({ ...base, productUSD: 20, frequent: true }).total).toBe(10.2);
  });
});

describe('impuestos courier Colombia', () => {
  it('compra personal ≤ USD 200 desde EE. UU.: sin arancel ni IVA', () => {
    const r = q({});
    expect(r.taxes.duty.amount).toBe(0);
    expect(r.taxes.iva.code).toBe('IVA_FREE_TLC_US');
    expect(r.status).toBe('ok');
  });

  it('≤ USD 200 desde otro país: sin arancel pero con IVA 19%', () => {
    const r = q({ origin: 'OTRO' });
    expect(r.taxes.duty.amount).toBe(0);
    expect(r.taxes.iva.amount).toBeCloseTo(r.taxes.customsValue * 0.19, 2);
  });

  it('6 o más unidades pierden la exclusión de IVA', () => {
    expect(q({ units: 6 }).taxes.iva.code).toBe('IVA_19');
  });

  it('> USD 200: arancel 10% sobre valor en aduana e IVA 19% sobre valor + arancel', () => {
    const r = q({ productUSD: 350 });
    const cv = r.taxes.customsValue;
    expect(r.taxes.duty.amount).toBeCloseTo(cv * 0.1, 2);
    expect(r.taxes.iva.amount).toBeCloseTo((cv + cv * 0.1) * 0.19, 1);
  });

  it('computador ≤ 50 UVT queda excluido de IVA aunque pague arancel', () => {
    const r = q({ productUSD: 600, category: 'computador', units: 1, weightLb: 5 });
    expect(r.taxes.duty.code).toBe('DUTY_10');
    expect(r.taxes.iva.code).toBe('IVA_EXCLUDED_COMPUTER');
  });

  it('celular caro paga IVA completo', () => {
    const r = q({ productUSD: 1100, category: 'celular', units: 1, weightLb: 2 });
    expect(r.taxes.iva.code).toBe('IVA_19');
  });

  it('bloquea envíos que superan USD 2.000, 50 kg o más de un celular', () => {
    expect(q({ productUSD: 2500 }).status).toBe('blocked');
    expect(q({ weightLb: 120 }).status).toBe('blocked');
    expect(q({ category: 'celular', units: 2 }).status).toBe('blocked');
  });

  it('el total suma producto + servicio + envío + impuestos', () => {
    const r = q({ productUSD: 350 });
    const t = r.totals;
    expect(t.totalUSD).toBeCloseTo(t.productUSD + t.serviceUSD + t.shippingUSD + t.taxesUSD, 2);
  });
});
