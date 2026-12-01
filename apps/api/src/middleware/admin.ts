import type { Request, RequestHandler } from 'express';
import { verifySession, type AdminAuth } from '../services/auth';

export const SESSION_COOKIE = 'bb_admin';

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return undefined;
}

/**
 * Protege las rutas del panel: sesión válida en cookie HttpOnly y, para cambios,
 * la cabecera `X-BryBall-Admin: 1` (obliga a un preflight CORS y frena CSRF).
 */
export function requireAdmin(auth: AdminAuth | null): RequestHandler {
  return (req, res, next) => {
    if (!auth) {
      res.status(503).json({ error: 'admin_disabled', message: 'El panel no está configurado (faltan ADMIN_EMAIL, ADMIN_PASSWORD y SESSION_SECRET).' });
      return;
    }
    const who = verifySession(readCookie(req, SESSION_COOKIE), auth.secret);
    if (!who) {
      res.status(401).json({ error: 'unauthorized', message: 'Inicia sesión para continuar.' });
      return;
    }
    if (req.method !== 'GET' && req.get('x-bryball-admin') !== '1') {
      res.status(403).json({ error: 'csrf', message: 'Solicitud no permitida.' });
      return;
    }
    res.locals.admin = who;
    next();
  };
}
