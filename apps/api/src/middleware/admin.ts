import { createHmac } from 'node:crypto';
import type { AdminUser } from '@bryball/core';
import type { Request, RequestHandler } from 'express';
import type { AdminUsersRepository } from '../repositories/adminUsersRepository';
import { verifySession } from '../services/auth';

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

/** Clave propia para las sesiones del panel (distinta de la de clientes). */
export const adminKey = (secret: string): string => createHmac('sha256', secret).update('bryball-admin-session').digest('hex');

/** Contenido firmado del token: id y versión de sesión del usuario. */
export const adminSubject = (id: number, version: number) => `a:${id}:${version}`;

export function adminFromRequest(req: Request, users: AdminUsersRepository, key: string): AdminUser | null {
  const sub = verifySession(readCookie(req, SESSION_COOKIE), key);
  const m = sub ? /^a:(\d+):(\d+)$/.exec(sub) : null;
  return m ? users.forSession(Number(m[1]), Number(m[2])) : null;
}

/**
 * Protege las rutas del panel: sesión válida en cookie HttpOnly y, para cambios,
 * la cabecera `X-BryBall-Admin: 1` (obliga a un preflight CORS y frena CSRF).
 */
export function requireAdmin(users: AdminUsersRepository, key: string): RequestHandler {
  return (req, res, next) => {
    if (!users.count()) {
      res.status(503).json({ error: 'admin_disabled', message: 'El panel no está configurado (define ADMIN_EMAIL, ADMIN_PASSWORD y SESSION_SECRET).' });
      return;
    }
    const user = adminFromRequest(req, users, key);
    if (!user) {
      res.status(401).json({ error: 'unauthorized', message: 'Inicia sesión para continuar.' });
      return;
    }
    if (req.method !== 'GET' && req.get('x-bryball-admin') !== '1') {
      res.status(403).json({ error: 'csrf', message: 'Solicitud no permitida.' });
      return;
    }
    res.locals.adminUser = user;
    next();
  };
}

/** Solo el administrador (no los trabajadores). */
export const requireOwner: RequestHandler = (_req, res, next) => {
  if ((res.locals.adminUser as AdminUser | undefined)?.role !== 'owner') {
    res.status(403).json({ error: 'forbidden', message: 'Solo el administrador puede hacer esto.' });
    return;
  }
  next();
};
