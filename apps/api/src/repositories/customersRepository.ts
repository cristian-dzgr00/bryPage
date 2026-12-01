import type { CartLine, CustomerAccount } from '@bryball/core';
import type { DB } from '../db/database';

interface Row {
  id: number;
  email: string;
  name: string;
  phone: string;
  document_id: string;
  city: string;
  address: string;
  password_hash: string;
  created_at: string;
}

const toAccount = (r: Row): CustomerAccount => ({
  id: r.id,
  name: r.name,
  email: r.email,
  phone: r.phone,
  documentId: r.document_id,
  city: r.city,
  address: r.address,
  createdAt: r.created_at,
});

export type ProfileInput = Pick<CustomerAccount, 'name' | 'phone' | 'documentId' | 'city' | 'address'>;

/** Cuentas de clientes y su bolsa guardada. */
export class CustomersRepository {
  constructor(private readonly db: DB) {}

  byId(id: number): CustomerAccount | null {
    const r = this.db.prepare('SELECT * FROM customers WHERE id = ?').get(id) as Row | undefined;
    return r ? toAccount(r) : null;
  }

  /** Para iniciar sesión: incluye el hash de la contraseña. */
  credentials(email: string): { account: CustomerAccount; passwordHash: string } | null {
    const r = this.db.prepare('SELECT * FROM customers WHERE email = ?').get(email.trim().toLowerCase()) as Row | undefined;
    return r ? { account: toAccount(r), passwordHash: r.password_hash } : null;
  }

  emailTaken(email: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM customers WHERE email = ?').get(email.trim().toLowerCase());
  }

  create(input: { name: string; email: string; phone: string; passwordHash: string }): CustomerAccount {
    const now = new Date().toISOString();
    const res = this.db
      .prepare('INSERT INTO customers (email, name, phone, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(input.email.trim().toLowerCase(), input.name, input.phone, input.passwordHash, now, now);
    return this.byId(Number(res.lastInsertRowid))!;
  }

  updateProfile(id: number, p: ProfileInput): CustomerAccount | null {
    this.db
      .prepare('UPDATE customers SET name = ?, phone = ?, document_id = ?, city = ?, address = ?, updated_at = ? WHERE id = ?')
      .run(p.name, p.phone, p.documentId, p.city, p.address, new Date().toISOString(), id);
    return this.byId(id);
  }

  getCart(id: number): CartLine[] {
    const r = this.db.prepare('SELECT items FROM carts WHERE customer_id = ?').get(id) as { items: string } | undefined;
    return r ? (JSON.parse(r.items) as CartLine[]) : [];
  }

  setCart(id: number, items: CartLine[]): void {
    this.db
      .prepare('INSERT INTO carts (customer_id, items, updated_at) VALUES (?, ?, ?) ON CONFLICT(customer_id) DO UPDATE SET items = excluded.items, updated_at = excluded.updated_at')
      .run(id, JSON.stringify(items), new Date().toISOString());
  }
}
