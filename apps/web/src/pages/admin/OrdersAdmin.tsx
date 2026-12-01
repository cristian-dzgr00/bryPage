import { ORDER_STATUS_LABEL } from '@bryball/core';
import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { useAsync } from '../../hooks/useAsync';
import { api } from '../../lib/api';
import { cop, usd } from '../../lib/format';

export function OrdersAdmin() {
  const res = useAsync(() => api.admin.orders(), []);
  const [open, setOpen] = useState<string | null>(null);
  const fmt = (d: string) => new Date(d).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <section>
      <div className="admin-head">
        <div>
          <h1>Pedidos</h1>
          <p className="muted">Los pagos se confirman con Bold automáticamente.</p>
        </div>
        <button type="button" className="btn btn-outline-dark" onClick={res.reload}>
          Actualizar
        </button>
      </div>
      {res.status === 'loading' && <p className="muted">Cargando…</p>}
      {res.status === 'error' && <p className="notice bad">{res.error.message}</p>}
      {res.status === 'ok' && res.data.length === 0 && (
        <div className="empty">
          <Icon name="receipt" size={40} />
          <h3>Todavía no hay pedidos</h3>
        </div>
      )}
      {res.status === 'ok' && res.data.length > 0 && (
        <div className="orders">
          {res.data.map((o) => (
            <article key={o.id} className={`card order-row ${open === o.id ? 'open' : ''}`}>
              <button type="button" className="order-sum" aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)}>
                <span className="order-id">{o.id}</span>
                <span>{o.customer.name}</span>
                <span className="muted">{fmt(o.createdAt)}</span>
                <strong className="num">{usd(o.totalUSD)}</strong>
                <span className={`pill st-${o.status}`}>{ORDER_STATUS_LABEL[o.status]}</span>
              </button>
              {open === o.id && (
                <div className="order-detail">
                  <div>
                    <h3>Cliente</h3>
                    <p>
                      {o.customer.name}
                      {o.customer.documentId ? ` · CC ${o.customer.documentId}` : ''}
                    </p>
                    <p>
                      <a href={`mailto:${o.customer.email}`}>{o.customer.email}</a> · <a href={`https://wa.me/${o.customer.phone.replace(/\D/g, '').replace(/^3/, '573')}`} target="_blank" rel="noopener noreferrer">{o.customer.phone}</a>
                    </p>
                    <p>
                      {[o.customer.address, o.customer.city, o.customer.department].filter(Boolean).join(', ')}
                    </p>
                    {o.customer.notes && <p className="muted">“{o.customer.notes}”</p>}
                  </div>
                  <div>
                    <h3>Productos</h3>
                    <ul>
                      {o.items.map((i) => (
                        <li key={`${i.productId}-${i.size}`}>
                          {i.qty} × {i.brand} {i.name} (talla {i.size}) — <span className="num">{usd(i.unitUSD * i.qty)}</span>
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
          ))}
        </div>
      )}
    </section>
  );
}
