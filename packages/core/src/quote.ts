import { computeServiceFee, computeShipping } from './pricing';
import { round2 } from './money';
import { computeTaxes } from './taxes';
import type { Quote, QuoteInput } from './types';

/** Calcula la cotización completa: servicio + envío + impuestos. */
export function buildQuote(input: QuoteInput): Quote {
  const service = computeServiceFee(input);
  const shipping = computeShipping(input);
  const taxes = computeTaxes(input, shipping);

  const totalUSD = round2(input.productUSD + service.total + shipping.total + taxes.total);

  return {
    input,
    service,
    shipping,
    taxes,
    totals: {
      productUSD: round2(input.productUSD),
      serviceUSD: service.total,
      shippingUSD: shipping.total,
      taxesUSD: taxes.total,
      totalUSD,
    },
    status: taxes.blocked.length > 0 ? 'blocked' : 'ok',
  };
}
