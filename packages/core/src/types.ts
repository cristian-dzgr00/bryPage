export type Category =
  | 'moda'
  | 'belleza'
  | 'hogar'
  | 'suplementos'
  | 'electronica'
  | 'celular'
  | 'computador'
  | 'lujo';

/** País desde donde se despacha el paquete hacia Colombia. */
export type Origin = 'US' | 'OTRO';

export interface QuoteInput {
  /** Valor FOB de la compra en USD (precio de los productos, sin envío). */
  productUSD: number;
  /** Número de unidades en el envío. */
  units: number;
  category: Category;
  origin: Origin;
  /** Peso estimado del paquete en libras. */
  weightLb: number;
  /** Cantidad de tiendas distintas en las que hay que comprar. */
  stores: number;
  urgent: boolean;
  frequent: boolean;
  /** Si la mercancía es para revender (pierde la exclusión de IVA). */
  commercial: boolean;
  /** Tasa de cambio COP por USD. */
  trm: number;
}

export interface FeeLine {
  label: string;
  amount: number;
}

export interface ServiceFee {
  tierLabel: string;
  lines: FeeLine[];
  total: number;
}

export interface ShippingCost {
  billableLb: number;
  freight: number;
  insurance: number;
  total: number;
}

export type TaxCode =
  | 'DUTY_FREE_UNDER_200'
  | 'DUTY_10'
  | 'IVA_FREE_TLC_US'
  | 'IVA_EXCLUDED_PHONE'
  | 'IVA_EXCLUDED_COMPUTER'
  | 'IVA_19';

export interface TaxLine {
  code: TaxCode;
  label: string;
  amount: number;
  explanation: string;
  legalRef: string;
}

export interface TaxResult {
  customsValue: number;
  duty: TaxLine;
  iva: TaxLine;
  total: number;
  blocked: string[];
  warnings: string[];
}

export interface Quote {
  input: QuoteInput;
  service: ServiceFee;
  shipping: ShippingCost;
  taxes: TaxResult;
  totals: {
    productUSD: number;
    serviceUSD: number;
    shippingUSD: number;
    taxesUSD: number;
    totalUSD: number;
  };
  status: 'ok' | 'blocked';
}
