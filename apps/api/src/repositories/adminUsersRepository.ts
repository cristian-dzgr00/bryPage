import type { AdminRole, AdminUser } from '@bryball/core';
import type { DB } from '../db/database';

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

  remove(id: number): boolean {
    return this.db.prepare('DELETE FROM admin_users WHERE id = ?').run(id).changes > 0;
  }
}
