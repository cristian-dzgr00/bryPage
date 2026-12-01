import { LB_TO_KG, TAX_RULES } from './config';
import { round2, uvtToUSD } from './money';
import type { QuoteInput, ShippingCost, TaxLine, TaxResult } from './types';

const R = TAX_RULES;

/**
 * Liquida arancel e IVA para la modalidad de tráfico postal y envíos urgentes (courier) en Colombia.
 * Base gravable del arancel: valor en aduana (FOB + flete + seguro).
 * Base gravable del IVA: valor en aduana + arancel.
 */
export function computeTaxes(input: QuoteInput, shipping: ShippingCost): TaxResult {
  const fob = input.productUSD;
  const customsValue = round2(fob + shipping.freight + shipping.insurance);
  const blocked: string[] = [];
  const warnings: string[] = [];

  if (fob > R.courierMaxFOB) {
    blocked.push(
      `El valor supera USD ${R.courierMaxFOB.toLocaleString('es-CO')}, el tope por envío de la modalidad courier. Hay que dividir la compra en varios envíos o hacer una importación ordinaria.`,
    );
  }
  const kg = input.weightLb * LB_TO_KG;
  if (kg > R.courierMaxKg) {
    blocked.push(`El paquete pesa unos ${kg.toFixed(1)} kg y el máximo por envío courier es ${R.courierMaxKg} kg.`);
  }
  if (input.category === 'celular' && input.units > R.phonesPerShipment) {
    blocked.push('La DIAN permite un solo celular por envío y por destinatario; envíalos por separado.');
  }

  // ── Arancel ────────────────────────────────────────────────
  const duty: TaxLine =
    fob <= R.dutyFreeLimitFOB
      ? {
          code: 'DUTY_FREE_UNDER_200',
          label: 'Arancel 0%',
          amount: 0,
          explanation: `Los envíos con valor FOB igual o menor a USD ${R.dutyFreeLimitFOB} no pagan arancel, sin importar el país de origen.`,
          legalRef: 'Decreto 1165 de 2019, art. 261 parágrafo; Decreto 1090 de 2020',
        }
      : {
          code: 'DUTY_10',
          label: 'Arancel 10%',
          amount: round2(customsValue * R.dutyRate),
          explanation: `Supera USD ${R.dutyFreeLimitFOB}: se cobra 10% sobre el valor en aduana (producto + flete + seguro).`,
          legalRef: 'Subpartida 98.07 — tráfico postal y envíos urgentes',
        };

  // ── IVA ────────────────────────────────────────────────────
  const ivaBase = customsValue + duty.amount;
  const perUnitCOP = (customsValue / Math.max(1, input.units)) * input.trm;
  const tlcApplies =
    input.origin === 'US' && fob <= R.ivaFreeLimitFOB && input.units <= R.maxUnitsIvaFree && !input.commercial;

  let iva: TaxLine;
  if (tlcApplies) {
    iva = {
      code: 'IVA_FREE_TLC_US',
      label: 'IVA 0% (TLC con EE. UU.)',
      amount: 0,
      explanation: `Sale de EE. UU., vale USD ${R.ivaFreeLimitFOB} o menos, tiene menos de 6 unidades y es para uso personal.`,
      legalRef: 'Estatuto Tributario art. 428 lit. j); TLC Colombia–EE. UU. art. 5.7',
    };
  } else if (input.category === 'celular' && perUnitCOP <= R.phoneUvtLimit * R.uvt) {
    iva = {
      code: 'IVA_EXCLUDED_PHONE',
      label: 'IVA 0% (celular/tablet excluido)',
      amount: 0,
      explanation: `Celulares y tablets de hasta ${R.phoneUvtLimit} UVT (unos USD ${uvtToUSD(R.phoneUvtLimit, R.uvt, input.trm)}) están excluidos de IVA.`,
      legalRef: 'Estatuto Tributario art. 424 num. 6',
    };
  } else if (input.category === 'computador' && perUnitCOP <= R.computerUvtLimit * R.uvt) {
    iva = {
      code: 'IVA_EXCLUDED_COMPUTER',
      label: 'IVA 0% (computador excluido)',
      amount: 0,
      explanation: `Computadores personales de hasta ${R.computerUvtLimit} UVT (unos USD ${uvtToUSD(R.computerUvtLimit, R.uvt, input.trm)}) están excluidos de IVA.`,
      legalRef: 'Estatuto Tributario art. 424 num. 5',
    };
  } else {
    iva = {
      code: 'IVA_19',
      label: 'IVA 19%',
      amount: round2(ivaBase * R.ivaRate),
      explanation: ivaReason(input, fob),
      legalRef: 'Estatuto Tributario arts. 420 y 459',
    };
  }

  if (fob > R.dutyFreeLimitFOB && fob <= R.dutyFreeLimitFOB * 1.15) {
    warnings.push(
      `Estás muy cerca del límite de USD ${R.dutyFreeLimitFOB}. Si divides la compra o bajas a USD ${R.dutyFreeLimitFOB}, podrías ahorrarte los impuestos.`,
    );
  }
  if (input.origin === 'US' && fob <= R.ivaFreeLimitFOB && input.units > R.maxUnitsIvaFree) {
    warnings.push('Con 6 o más unidades la DIAN puede considerar la compra comercial y cobrar IVA.');
  }
  if (input.category === 'celular') {
    warnings.push('La guía del envío debe llevar el IMEI del celular para que la DIAN lo deje ingresar.');
  }

  return { customsValue, duty, iva, total: round2(duty.amount + iva.amount), blocked, warnings };
}

function ivaReason(input: QuoteInput, fob: number): string {
  if (input.commercial) return 'La mercancía es para revender: paga 19% sobre valor en aduana + arancel.';
  if (fob > R.ivaFreeLimitFOB) return `Supera USD ${R.ivaFreeLimitFOB}: paga 19% sobre valor en aduana + arancel.`;
  if (input.origin !== 'US') return 'Solo los envíos que salen de EE. UU. tienen exclusión de IVA por TLC: paga 19%.';
  return 'Con 6 o más unidades no aplica la exclusión del TLC: paga 19%.';
}

