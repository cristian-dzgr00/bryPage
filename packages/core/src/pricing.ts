import { CATEGORIES, SERVICE_CONFIG, SHIPPING_CONFIG } from './config';
import { round2 } from './money';
import type { FeeLine, QuoteInput, ServiceFee, ShippingCost } from './types';

type Tier = (typeof SERVICE_CONFIG.tiers)[number];

export function findTier(productUSD: number): Tier {
  const tiers = SERVICE_CONFIG.tiers;
  return tiers.find((t) => productUSD <= t.upTo) ?? tiers[tiers.length - 1]!;
}

/**
 * Tarifa del personal shopper.
 * Base por tramo de valor + recargo por categoría + tiendas extra + urgencia + unidades extra,
 * con descuento para clientes frecuentes y un mínimo garantizado.
 */
export function computeServiceFee(input: QuoteInput): ServiceFee {
  const tier = findTier(input.productUSD);
  const lines: FeeLine[] = [];

  const base = tier.base + tier.pct * Math.max(0, input.productUSD - tier.from);
  lines.push({
    label: tier.pct > 0 ? `${tier.label}: USD ${tier.base} + ${tier.pct * 100}% del excedente` : tier.label,
    amount: round2(base),
  });

  const cat = CATEGORIES[input.category];
  if (cat.surcharge > 0) {
    lines.push({ label: `Recargo ${cat.label.toLowerCase()} (${cat.reason})`, amount: cat.surcharge });
  }

  const extraStores = Math.max(0, input.stores - 1);
  if (extraStores > 0) {
    lines.push({
      label: `${extraStores} tienda${extraStores > 1 ? 's' : ''} adicional${extraStores > 1 ? 'es' : ''}`,
      amount: extraStores * SERVICE_CONFIG.extraStoreFee,
    });
  }

  const extraUnits = Math.max(0, input.units - SERVICE_CONFIG.unitsIncluded);
  if (extraUnits > 0) {
    lines.push({
      label: `${extraUnits} unidad${extraUnits > 1 ? 'es' : ''} extra (incluye ${SERVICE_CONFIG.unitsIncluded})`,
      amount: round2(extraUnits * SERVICE_CONFIG.extraUnitFee),
    });
  }

  if (input.urgent) lines.push({ label: 'Compra urgente (mismo día)', amount: SERVICE_CONFIG.urgentFee });

  const subtotal = lines.reduce((s, l) => s + l.amount, 0);

  if (input.frequent) {
    lines.push({
      label: `Descuento cliente frecuente (${SERVICE_CONFIG.frequentDiscount * 100}%)`,
      amount: -round2(subtotal * SERVICE_CONFIG.frequentDiscount),
    });
  }

  let total = round2(lines.reduce((s, l) => s + l.amount, 0));
  if (total < SERVICE_CONFIG.minimumFee) {
    lines.push({ label: 'Ajuste a tarifa mínima', amount: round2(SERVICE_CONFIG.minimumFee - total) });
    total = SERVICE_CONFIG.minimumFee;
  }

  return { tierLabel: tier.label, lines, total };
}

export function computeShipping(input: QuoteInput): ShippingCost {
  const billableLb = Math.max(SHIPPING_CONFIG.minLb, Math.ceil(input.weightLb));
  const freight = round2(billableLb * SHIPPING_CONFIG.ratePerLb);
  const insurance = round2(input.productUSD * SHIPPING_CONFIG.insurancePct);
  return { billableLb, freight, insurance, total: round2(freight + insurance) };
}
