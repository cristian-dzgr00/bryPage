import express, { Router } from 'express';
import type { DB } from '../db/database';
import { mapBoldStatus, verifyWebhookSignature, type BoldConfig } from '../services/bold';
import type { OrdersService } from '../services/orders';

interface BoldEvent {
  id?: string;
  type?: string;
  subject?: string;
  data?: { payment_id?: string; payment_method?: string; metadata?: { reference?: string | null } };
}

/**
 * Webhook de Bold. Verifica la firma HMAC sobre el cuerpo crudo, responde 200 rápido
 * y es idempotente (cada notificación se procesa una sola vez).
 */
export function paymentsRouter(db: DB, bold: BoldConfig | null, service: OrdersService, testMode: boolean): Router {
  const r = Router();
  r.post('/bold/webhook', express.raw({ type: '*/*', limit: '64kb' }), (req, res) => {
    if (!bold) {
      res.status(503).end();
      return;
    }
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
    const key = testMode ? '' : bold.secretKey;
    if (!verifyWebhookSignature(raw, req.get('x-bold-signature'), key)) {
      res.status(401).json({ error: 'invalid_signature' });
      return;
    }
    let event: BoldEvent;
    try {
      event = JSON.parse(raw.toString('utf8')) as BoldEvent;
    } catch {
      res.status(400).json({ error: 'invalid_json' });
      return;
    }
    const eventId = event.id ?? '';
    const reference = event.data?.metadata?.reference ?? null;
    const status = mapBoldStatus(event.type);
    if (eventId) {
      const seen = db.prepare('INSERT OR IGNORE INTO webhook_events (id, received_at) VALUES (?, ?)').run(eventId, new Date().toISOString());
      if (seen.changes === 0) {
        res.status(200).json({ ok: true, duplicate: true });
        return;
      }
    }
    if (reference && status) {
      service.applyPayment(reference, status, { boldTxId: event.data?.payment_id ?? event.subject ?? null, paymentMethod: event.data?.payment_method ?? null });
    }
    res.status(200).json({ ok: true });
  });
  return r;
}
