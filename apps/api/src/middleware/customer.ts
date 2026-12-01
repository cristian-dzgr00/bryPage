import { createHmac } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { verifySession } from '../services/auth';
import { readCookie } from './admin';

export const CUSTOMER_COOKIE = 'bb_cliente';
export const CUSTOMER_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 días

/** Clave propia para las sesiones de clientes: un token de cliente nunca sirve en el panel ni al revés. */
export const customerKey = (secret: string): string => createHmac('sha256', secret).update('bryball-customer-session').digest('hex');

/** Id del cliente con sesión válida, o null. */
export function customerId(req: Request, key: string): number | null {
  const sub = verifySession(readCookie(req, CUSTOMER_COOKIE), key);
  const id = sub?.startsWith('c:') ? Number(sub.slice(2)) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function requireCustomer(key: string): RequestHandler {
  return (req, res, next) => {
    const id = customerId(req, key);
    if (!id) {
      res.status(401).json({ error: 'unauthorized', message: 'Inicia sesión para continuar.' });
      return;
    }
    res.locals.customerId = id;
    next();
  };
}
