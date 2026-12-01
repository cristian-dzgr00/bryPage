import { createHash, createHmac } from 'node:crypto';
import type { OrderStatus } from '@bryball/core';
import { safeEqual } from './auth';

export interface BoldConfig {
  apiKey: string;
  secretKey: string;
}

/**
 * Firma de integridad del Botón de pagos: SHA-256 de `{orderId}{amount}{currency}{secretKey}` sin separadores.
 * Se calcula SIEMPRE en el servidor para que nadie pueda cambiar el monto.
 */
export function integritySignature(orderId: string, amount: number, currency: string, secretKey: string): string {
  return createHash('sha256').update(`${orderId}${amount}${currency}${secretKey}`).digest('hex');
}

/**
 * Verifica la firma del webhook: HMAC-SHA256 (hex) del cuerpo crudo codificado en Base64, con la llave secreta.
 * En el ambiente de pruebas Bold firma con llave vacía.
 */
export function verifyWebhookSignature(rawBody: Buffer, signature: string | undefined, secretKey: string): boolean {
  if (!signature) return false;
  const expected = createHmac('sha256', secretKey).update(rawBody.toString('base64')).digest('hex');
  return safeEqual(expected, signature);
}

/** Traduce los estados de Bold a los de la tienda. null = sin cambio (aún en proceso). */
export function mapBoldStatus(s: string | undefined | null): OrderStatus | null {
  switch (s) {
    case 'APPROVED':
    case 'SALE_APPROVED':
      return 'paid';
    case 'REJECTED':
    case 'SALE_REJECTED':
      return 'rejected';
    case 'FAILED':
      return 'failed';
    case 'VOIDED':
    case 'VOID_APPROVED':
      return 'voided';
    default:
      return null;
  }
}

export interface VoucherResult {
  status: string;
  transactionId?: string;
  paymentMethod?: string;
}

export type FetchVoucher = (orderId: string) => Promise<VoucherResult | null>;

/** Consulta el estado de una venta del Botón de pagos en la API de Bold. */
export function boldVoucherFetcher(cfg: BoldConfig, fetchImpl: typeof fetch = fetch): FetchVoucher {
  return async (orderId) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetchImpl(`https://payments.api.bold.co/v2/payment-voucher/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `x-api-key ${cfg.apiKey}` },
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { payment_status?: string; transaction_id?: string; payment_method?: string };
      return { status: body.payment_status ?? 'NO_TRANSACTION_FOUND', transactionId: body.transaction_id, paymentMethod: body.payment_method };
    } catch {
      return null;
    } finally {
      clearTimeout(t);
    }
  };
}
