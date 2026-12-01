import { randomBytes } from 'node:crypto';
import { usdToCop, type CartLine, type Customer, type OrderItem, type OrderStatus } from '@bryball/core';
import { round2 } from '@bryball/core';
import { tx, type DB } from '../db/database';
import type { OrdersRepository, StoredOrder } from '../repositories/ordersRepository';
import type { ProductsRepository } from '../repositories/productsRepository';

export class OrderError extends Error {
  constructor(
    message: string,
    readonly details: { productId?: number; size?: string }[] = [],
  ) {
    super(message);
  }
}

const orderId = () => {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  return `BB-${ymd}-${randomBytes(4).toString('hex').toUpperCase()}`;
};

export class OrdersService {
  constructor(
    private readonly db: DB,
    private readonly products: ProductsRepository,
    private readonly orders: OrdersRepository,
  ) {}

  /**
   * Crea un pedido a partir de la bolsa. Los precios y el stock se toman de la base de datos,
   * nunca de lo que envía el navegador.
   */
  create(lines: CartLine[], customer: Customer, trm: number, customerId: number | null = null): StoredOrder {
    const merged = new Map<string, CartLine>();
    for (const l of lines) {
      const k = `${l.productId}::${l.size}`;
      const prev = merged.get(k);
      merged.set(k, { ...l, qty: (prev?.qty ?? 0) + l.qty });
    }
    const wanted = [...merged.values()];
    const catalog = this.products.byIds([...new Set(wanted.map((l) => l.productId))]);

    const problems: { productId?: number; size?: string }[] = [];
    const items: OrderItem[] = [];
    for (const l of wanted) {
      const p = catalog.get(l.productId);
      const size = p?.sizes.find((s) => s.label === l.size);
      if (!p || !p.active || !size || size.stock < l.qty) {
        problems.push({ productId: l.productId, size: l.size });
        continue;
      }
      items.push({ productId: p.id, slug: p.slug, name: p.name, brand: p.brand, size: l.size, qty: l.qty, unitUSD: p.priceUSD, image: p.images[0] ?? null });
    }
    if (problems.length) throw new OrderError('Algunos productos ya no están disponibles en la talla o cantidad elegida.', problems);
    if (!items.length) throw new OrderError('La bolsa está vacía.');

    const subtotalUSD = round2(items.reduce((s, i) => s + i.unitUSD * i.qty, 0));
    const totalUSD = subtotalUSD;
    return this.orders.create({
      id: orderId(),
      accessToken: randomBytes(18).toString('base64url'),
      customerId,
      customer,
      items,
      subtotalUSD,
      totalUSD,
      trm,
      amountCOP: usdToCop(totalUSD, trm),
    });
  }

  /**
   * Aplica un estado de pago. Es idempotente: el stock se descuenta una sola vez, la primera vez que el pedido queda pagado.
   */
  applyPayment(id: string, status: OrderStatus, extra: { boldTxId?: string | null; paymentMethod?: string | null } = {}): StoredOrder | null {
    return tx(this.db, () => {
      const order = this.orders.byId(id);
      if (!order) return null;
      if (order.status === 'paid' && status !== 'voided') return order; // un pago aprobado no se revierte salvo anulación
      this.orders.setStatus(id, status, extra);
      if (status === 'paid' && !order.stockApplied) {
        order.items.forEach((i) => this.products.decrementStock(i.productId, i.size, i.qty));
        this.orders.markStockApplied(id);
        // La compra quedó pagada: se vacía la bolsa guardada del cliente
        if (order.customerId) this.db.prepare('DELETE FROM carts WHERE customer_id = ?').run(order.customerId);
      }
      return this.orders.byId(id);
    });
  }
}
