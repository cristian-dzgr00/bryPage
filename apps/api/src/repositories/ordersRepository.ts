import type { Customer, Order, OrderItem, OrderStatus } from '@bryball/core';
import type { DB } from '../db/database';

interface Row {
  id: string;
  access_token: string;
  status: string;
  customer: string;
  items: string;
  subtotal_usd: number;
  total_usd: number;
  trm: number;
  amount_cop: number;
  bold_tx_id: string | null;
  payment_method: string | null;
  stock_applied: number;
  created_at: string;
  updated_at: string;
  paid_at: string | null;
  customer_id: number | null;
}

export interface StoredOrder extends Order {
  accessToken: string;
  stockApplied: boolean;
}

const toOrder = (r: Row): StoredOrder => ({
  id: r.id,
  accessToken: r.access_token,
  customerId: r.customer_id ?? null,
  status: r.status as OrderStatus,
  customer: JSON.parse(r.customer) as Customer,
  items: JSON.parse(r.items) as OrderItem[],
  subtotalUSD: r.subtotal_usd,
  totalUSD: r.total_usd,
  trm: r.trm,
  amountCOP: r.amount_cop,
  boldTxId: r.bold_tx_id,
  paymentMethod: r.payment_method,
  stockApplied: !!r.stock_applied,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  paidAt: r.paid_at,
});

export class OrdersRepository {
  constructor(private readonly db: DB) {}

  create(o: Omit<StoredOrder, 'createdAt' | 'updatedAt' | 'paidAt' | 'boldTxId' | 'paymentMethod' | 'stockApplied' | 'status'>): StoredOrder {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO orders (id, access_token, status, customer_id, customer, items, subtotal_usd, total_usd, trm, amount_cop, created_at, updated_at)
         VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(o.id, o.accessToken, o.customerId, JSON.stringify(o.customer), JSON.stringify(o.items), o.subtotalUSD, o.totalUSD, o.trm, o.amountCOP, now, now);
    return this.byId(o.id)!;
  }

  byId(id: string): StoredOrder | null {
    const r = this.db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Row | undefined;
    return r ? toOrder(r) : null;
  }

  byCustomer(customerId: number, limit = 100): StoredOrder[] {
    return (this.db.prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT ?').all(customerId, limit) as unknown as Row[]).map(toOrder);
  }

  list(limit = 200): StoredOrder[] {
    return (this.db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT ?').all(limit) as unknown as Row[]).map(toOrder);
  }

  setStatus(id: string, status: OrderStatus, extra: { boldTxId?: string | null; paymentMethod?: string | null } = {}): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE orders SET status = ?, bold_tx_id = COALESCE(?, bold_tx_id), payment_method = COALESCE(?, payment_method), updated_at = ?,
         paid_at = CASE WHEN ? = 'paid' AND paid_at IS NULL THEN ? ELSE paid_at END WHERE id = ?`,
      )
      .run(status, extra.boldTxId ?? null, extra.paymentMethod ?? null, now, status, now, id);
  }

  markStockApplied(id: string): void {
    this.db.prepare('UPDATE orders SET stock_applied = 1 WHERE id = ?').run(id);
  }
}

export class SettingsRepository {
  constructor(private readonly db: DB) {}
  get(key: string): string | null {
    const r = this.db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined;
    return r?.value ?? null;
  }
  set(key: string, value: string): void {
    this.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
  }
}
