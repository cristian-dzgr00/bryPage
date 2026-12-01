import type { AdminRole, AdminUser } from '@bryball/core';
import { createHash, randomBytes } from 'node:crypto';
import type { DB } from '../db/database';

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutos

interface Row {
  id: number;
  email: string;
  name: string;
  role: string;
  password_hash: string;
  active: number;
  session_version: number;
  created_at: string;
}

const toUser = (r: Row): AdminUser => ({ id: r.id, name: r.name, email: r.email, role: r.role as AdminRole, active: !!r.active, createdAt: r.created_at });

/** Usuarios del panel. La contraseña nunca sale de aquí salvo para verificarla. */
export class AdminUsersRepository {
  constructor(private readonly db: DB) {}

  private row(id: number): Row | undefined {
    return this.db.prepare('SELECT * FROM admin_users WHERE id = ?').get(id) as Row | undefined;
  }

  count(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM admin_users').get() as { n: number }).n;
  }

  byId(id: number): AdminUser | null {
    const r = this.row(id);
    return r ? toUser(r) : null;
  }

  /** Usuario activo cuya sesión sigue vigente (la versión cambia al cambiar la contraseña o desactivarlo). */
  forSession(id: number, version: number): AdminUser | null {
    const r = this.row(id);
    return r && r.active && r.session_version === version ? toUser(r) : null;
  }

  credentials(email: string): { user: AdminUser; passwordHash: string; version: number } | null {
    const r = this.db.prepare('SELECT * FROM admin_users WHERE email = ?').get(email.trim().toLowerCase()) as Row | undefined;
    return r ? { user: toUser(r), passwordHash: r.password_hash, version: r.session_version } : null;
  }

  passwordHash(id: number): string | null {
    return this.row(id)?.password_hash ?? null;
  }

  version(id: number): number {
    return this.row(id)?.session_version ?? 0;
  }

  emailTaken(email: string, ignoreId?: number): boolean {
    const r = this.db.prepare('SELECT id FROM admin_users WHERE email = ?').get(email.trim().toLowerCase()) as { id: number } | undefined;
    return !!r && r.id !== ignoreId;
  }

  list(): AdminUser[] {
    return (this.db.prepare("SELECT * FROM admin_users ORDER BY role = 'staff', created_at").all() as unknown as Row[]).map(toUser);
  }

  activeOwners(): number {
    return (this.db.prepare("SELECT COUNT(*) AS n FROM admin_users WHERE role = 'owner' AND active = 1").get() as { n: number }).n;
  }

  create(u: { name: string; email: string; role: AdminRole; passwordHash: string }): AdminUser {
    const now = new Date().toISOString();
    const res = this.db
      .prepare('INSERT INTO admin_users (email, name, role, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(u.email.trim().toLowerCase(), u.name, u.role, u.passwordHash, now, now);
    return this.byId(Number(res.lastInsertRowid))!;
  }

  /** Cambia nombre, rol o estado. Desactivar cierra sus sesiones abiertas. */
  update(id: number, u: { name: string; role: AdminRole; active: boolean }): AdminUser | null {
    const cur = this.row(id);
    if (!cur) return null;
    const bump = cur.active && !u.active ? 1 : 0;
    this.db
      .prepare('UPDATE admin_users SET name = ?, role = ?, active = ?, session_version = session_version + ?, updated_at = ? WHERE id = ?')
      .run(u.name, u.role, u.active ? 1 : 0, bump, new Date().toISOString(), id);
    return this.byId(id);
  }

  setEmail(id: number, email: string): AdminUser | null {
    this.db.prepare('UPDATE admin_users SET email = ?, updated_at = ? WHERE id = ?').run(email.trim().toLowerCase(), new Date().toISOString(), id);
    return this.byId(id);
  }

  /** Nueva contraseña: cierra todas las sesiones abiertas de ese usuario. */
  setPassword(id: number, passwordHash: string): void {
    this.db
      .prepare('UPDATE admin_users SET password_hash = ?, session_version = session_version + 1, updated_at = ? WHERE id = ?')
      .run(passwordHash, new Date().toISOString(), id);
  }

  /** Crea un enlace de recuperación (anula los anteriores). Devuelve el token en claro, que solo viaja en el enlace. */
  createReset(userId: number): string {
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    this.db.prepare('DELETE FROM admin_password_resets WHERE user_id = ?').run(userId);
    this.db
      .prepare('INSERT INTO admin_password_resets (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .run(userId, sha256(token), new Date(now + RESET_TTL_MS).toISOString(), new Date(now).toISOString());
    return token;
  }

  /** Usuario dueño de un enlace vigente y sin usar, o null. */
  resetOwner(token: string): AdminUser | null {
    const r = this.db
      .prepare('SELECT user_id FROM admin_password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?')
      .get(sha256(token), new Date().toISOString()) as { user_id: number } | undefined;
    const u = r ? this.byId(r.user_id) : null;
    return u?.active ? u : null;
  }

  /** Cambia la contraseña con el enlace y lo deja usado (sirve una sola vez). */
  consumeReset(token: string, passwordHash: string): AdminUser | null {
    const u = this.resetOwner(token);
    if (!u) return null;
    this.setPassword(u.id, passwordHash);
    this.db.prepare('UPDATE admin_password_resets SET used_at = ? WHERE token_hash = ?').run(new Date().toISOString(), sha256(token));
    return u;
  }

  /** Ids de usuarios con una solicitud de recuperación vigente (para avisarle al administrador). */
  pendingResets(): number[] {
    return (
      this.db.prepare('SELECT user_id FROM admin_password_resets WHERE used_at IS NULL AND expires_at > ?').all(new Date().toISOString()) as { user_id: number }[]
    ).map((r) => r.user_id);
  }

  remove(id: number): boolean {
    return this.db.prepare('DELETE FROM admin_users WHERE id = ?').run(id).changes > 0;
  }
}
