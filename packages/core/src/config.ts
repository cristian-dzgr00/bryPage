import type { Category } from './types';

/**
 * Tarifas del servicio de personal shopper.
 * El pedido estándar (compras entre USD 50 y USD 200) cuesta USD 20.
 * Cambia estos valores para ajustar tus precios sin tocar la lógica.
 */
export const SERVICE_CONFIG = {
  tiers: [
    { upTo: 50, base: 12, pct: 0, from: 0, label: 'Pedido mini (hasta USD 50)' },
    { upTo: 200, base: 20, pct: 0, from: 0, label: 'Pedido estándar (USD 50–200)' },
    { upTo: 500, base: 20, pct: 0.06, from: 200, label: 'Pedido mediano (USD 200–500)' },
    { upTo: 1000, base: 38, pct: 0.05, from: 500, label: 'Pedido grande (USD 500–1.000)' },
    { upTo: 2000, base: 63, pct: 0.04, from: 1000, label: 'Pedido premium (USD 1.000–2.000)' },
  ],
  minimumFee: 10,
  extraStoreFee: 5,
  urgentFee: 10,
  unitsIncluded: 5,
  extraUnitFee: 1.5,
  frequentDiscount: 0.15,
} as const;

export interface CategoryInfo {
  label: string;
  surcharge: number;
  reason: string;
}

export const CATEGORIES: Record<Category, CategoryInfo> = {
  moda: { label: 'Ropa, calzado y accesorios', surcharge: 0, reason: '' },
  belleza: { label: 'Belleza y cuidado personal', surcharge: 0, reason: '' },
  hogar: { label: 'Hogar y otros', surcharge: 0, reason: '' },
  suplementos: { label: 'Suplementos y vitaminas', surcharge: 5, reason: 'revisión de registro y etiquetas' },
  electronica: { label: 'Electrónica y accesorios', surcharge: 8, reason: 'verificación de compatibilidad y garantía' },
  celular: { label: 'Celular o tablet', surcharge: 10, reason: 'verificación de IMEI y bandas' },
  computador: { label: 'Computador o portátil', surcharge: 10, reason: 'verificación de especificaciones y garantía' },
  lujo: { label: 'Relojes, joyas y artículos de lujo', surcharge: 15, reason: 'autenticación y empaque reforzado' },
};

/** Costos de envío desde el casillero hasta Colombia (estimados, editables). */
export const SHIPPING_CONFIG = {
  ratePerLb: 5.5,
  minLb: 1,
  insurancePct: 0.02,
} as const;

/**
 * Reglas aduaneras de la modalidad de tráfico postal y envíos urgentes (courier).
 * Revisadas el 1 de diciembre de 2026.
 *
 * - Arancel 0% si el valor FOB es ≤ USD 200 (Decreto 1165 de 2019, art. 261 par.; Decreto 1090 de 2020).
 * - IVA excluido si FOB ≤ USD 200, el envío sale de EE. UU. (TLC), < 6 unidades y sin fines comerciales
 *   (Estatuto Tributario art. 428 lit. j).
 * - Sobre USD 200: arancel 10% + IVA 19% (subpartida general 98.07).
 * - Tope de la modalidad: USD 2.000 y 50 kg por envío; un celular por envío.
 * - Celulares/tablets ≤ 22 UVT y computadores ≤ 50 UVT están excluidos de IVA (ET art. 424).
 * - El umbral de USD 50 del Decreto Legislativo 1474 de 2025 no aplica: la Corte lo suspendió
 *   el 29-ene-2026 y lo declaró inexequible (Sentencia C-079 de 2026).
 */
export const TAX_RULES = {
  dutyFreeLimitFOB: 200,
  ivaFreeLimitFOB: 200,
  maxUnitsIvaFree: 5,
  courierMaxFOB: 2000,
  courierMaxKg: 50,
  phonesPerShipment: 1,
  dutyRate: 0.1,
  ivaRate: 0.19,
  uvt: 52374,
  uvtYear: 2026,
  phoneUvtLimit: 22,
  computerUvtLimit: 50,
  lastReviewed: '2026-12-01',
} as const;

export const DEFAULT_TRM = 3300;
export const LB_TO_KG = 0.45359237;
