import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 horas

/** Hash de contraseña con scrypt y sal aleatoria ("sal:hash" en hex). */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(password, salt, 64).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, hashHex] = stored.split(':');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

export const safeEqual = (a: string, b: string): boolean => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Token de sesión firmado con HMAC: base64url(payload).firma */
export function signSession(email: string, secret: string, now = Date.now(), ttlMs = TOKEN_TTL_MS): string {
  const payload = Buffer.from(JSON.stringify({ sub: email, exp: now + ttlMs })).toString('base64url');
  const sig = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined, secret: string, now = Date.now()): string | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub: string; exp: number };
    return data.exp > now ? data.sub : null;
  } catch {
    return null;
  }
}

export interface AdminAuth {
  email: string;
  passwordHash: string;
  secret: string;
}

/** Construye la configuración del panel a partir del entorno; null si falta algo (panel deshabilitado). */
export function adminAuthFromEnv(e: { ADMIN_EMAIL?: string; ADMIN_PASSWORD?: string; SESSION_SECRET?: string }): AdminAuth | null {
  if (!e.ADMIN_EMAIL || !e.ADMIN_PASSWORD || !e.SESSION_SECRET) return null;
  return { email: e.ADMIN_EMAIL.toLowerCase(), passwordHash: hashPassword(e.ADMIN_PASSWORD), secret: e.SESSION_SECRET };
}
