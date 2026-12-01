import { ORDER_STATUS_LABEL } from '@bryball/core';
import { useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { useAsync } from '../../hooks/useAsync';
import { api, type PublicOrder } from '../../lib/api';
import { cop, usd } from '../../lib/format';

type GroupBy = 'fecha' | 'marca' | 'cliente';
const fmt = (d: string) => new Date(d).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

/** Agrupa los pedidos por marca (un pedido con varias marcas aparece en cada una) o por cliente. */
function groupOrders(orders: PublicOrder[], by: GroupBy): { key: string; title: string; orders: PublicOrder[] }[] {
  if (by === 'fecha') return [{ key: 'all', title: '', orders }];
  const map = new Map<string, { key: string; title: string; orders: PublicOrder[] }>();
  for (const o of orders) {
    const keys =
      by === 'marca'
        ? [...new Map(o.items.map((i) => [i.brand.trim().toLowerCase() || 'sin marca', i.brand.trim() || 'Sin marca'])).entries()]
        : [[o.customerId ? `id:${o.customerId}` : o.customer.email.toLowerCase(), o.customer.name] as [string, string]];
    for (const [key, title] of keys) {
      if (!map.has(key)) map.set(key, { key, title, orders: [] });
      map.get(key)!.orders.push(o);
    }
  }
  return [...map.values()].sort((a, b) => a.title.localeCompare(b.title, 'es'));
}

export function OrdersAdmin() {
  const res = useAsync(() => api.admin.orders(), []);
  const [open, setOpen] = useState<string | null>(null);
  const [by, setBy] = useState<GroupBy>('fecha');
  const groups = useMemo(() => (res.status === 'ok' ? groupOrders(res.data, by) : []), [res, by]);

  return (
    <section>
      <div className="admin-head">
        <div>
          <h1>Pedidos</h1>
          <p className="muted">Los pagos se confirman con Bold automáticamente.</p>
        </div>
        <div className="row-btns orders-tools">
          <label className="orders-sort">
            <span>Organizar por</span>
            <select value={by} onChange={(e) => setBy(e.target.value as GroupBy)}>
              <option value="fecha">Fecha</option>
              <option value="marca">Marca</option>
              <option value="cliente">Cliente</option>
            </select>
          </label>
          <button type="button" className="btn btn-outline-dark" onClick={res.reload}>
            Actualizar
          </button>
          <a className="btn btn-red" href="/api/admin/orders/export.pdf" download>
            <Icon name="receipt" size={18} /> Exportar pedidos
          </a>
        </div>
      </div>
      {res.status === 'loading' && <p className="muted">Cargando…</p>}
      {res.status === 'error' && <p className="notice bad">{res.error.message}</p>}
      {res.status === 'ok' && res.data.length === 0 && (
        <div className="empty">
          <Icon name="receipt" size={40} />
          <h3>Todavía no hay pedidos</h3>
        </div>
      )}
      {res.status === 'ok' &&
        res.data.length > 0 &&
        groups.map((g) => (
          <div key={g.key} className="order-group">
            {g.title && (
              <h2 className="order-group-title">
                {g.title}{' '}
                <small className="muted">
                  {g.orders.length} {g.orders.length === 1 ? 'pedido' : 'pedidos'}
                </small>
              </h2>
            )}
            <div className="orders">
              {g.orders.map((o) => (
                <OrderCard
                  key={`${g.key}-${o.id}`}
                  o={o}
                  open={open === `${g.key}-${o.id}`}
                  onToggle={() => setOpen(open === `${g.key}-${o.id}` ? null : `${g.key}-${o.id}`)}
                />
              ))}
            </div>
          </div>
        ))}
    </section>
  );
}

function OrderCard({ o, open, onToggle }: { o: PublicOrder; open: boolean; onToggle: () => void }) {
  return (
    <article className={`card order-row ${open ? 'open' : ''}`}>
      <button type="button" className="order-sum" aria-expanded={open} onClick={onToggle}>
        <span className="order-id">{o.id}</span>
        <span>{o.customer.name}</span>
        <span className="muted">{fmt(o.createdAt)}</span>
        <strong className="num">{usd(o.totalUSD)}</strong>
        <span className={`pill st-${o.status}`}>{ORDER_STATUS_LABEL[o.status]}</span>
      </button>
      {open && (
        <div className="order-detail">
          <div>
            <h3>Cliente</h3>
            <p>
              {o.customer.name}
              {o.customer.documentId ? ` · CC ${o.customer.documentId}` : ''}
            </p>
            <p>
              <a href={`mailto:${o.customer.email}`}>{o.customer.email}</a> ·{' '}
              <a href={`https://wa.me/${o.customer.phone.replace(/\D/g, '').replace(/^3/, '573')}`} target="_blank" rel="noopener noreferrer">
                {o.customer.phone}
              </a>
            </p>
            <p>{[o.customer.address, o.customer.city, o.customer.department].filter(Boolean).join(', ')}</p>
            {o.customer.notes && <p className="muted">“{o.customer.notes}”</p>}
          </div>
          <div>
            <h3>Productos</h3>
            <ul>
              {o.items.map((i) => (
                <li key={`${i.productId}-${i.size}`}>
                  {i.qty} × {i.brand} {i.name} (talla {i.size}) — <span className="num">{usd(i.unitUSD * i.qty)}</span>{' '}
                  <a className="see-product" href={`/producto/${i.slug}`} target="_blank" rel="noopener noreferrer">
                    Ver producto
                  </a>
                </li>
              ))}
            </ul>
            <p>
              Cobro: <strong className="num">{cop(o.amountCOP)}</strong> (TRM {cop(o.trm)}){o.paymentMethod ? ` · ${o.paymentMethod}` : ''}
              {o.boldTxId ? ` · Tx ${o.boldTxId}` : ''}
            </p>
            {o.paidAt && <p className="muted">Pagado el {fmt(o.paidAt)}</p>}
          </div>
        </div>
      )}
    </article>
  );
}
