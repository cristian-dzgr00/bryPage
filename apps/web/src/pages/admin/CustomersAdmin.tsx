import { ORDER_STATUS_LABEL, type CustomerSummary } from '@bryball/core';
import { useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { useAsync } from '../../hooks/useAsync';
import { api, type PublicOrder } from '../../lib/api';
import { usd } from '../../lib/format';

const fmt = (d: string) => new Date(d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
/** Enlace de WhatsApp para un celular colombiano (agrega el 57 si falta). */
const waTo = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  return `https://wa.me/${digits.length === 10 && digits.startsWith('3') ? `57${digits}` : digits}`;
};

/** Clientes registrados: sus datos de contacto y entrega, y sus pedidos. */
export function CustomersAdmin() {
  const res = useAsync(() => api.admin.customers(), []);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const list = useMemo(() => {
    const all = res.status === 'ok' ? res.data : [];
    const n = q.trim().toLowerCase();
    return n ? all.filter((c) => `${c.name} ${c.email} ${c.phone} ${c.city} ${c.department}`.toLowerCase().includes(n)) : all;
  }, [res, q]);

  return (
    <section>
      <div className="admin-head">
        <div>
          <h1>Clientes</h1>
          <p className="muted">{res.status === 'ok' ? `${res.data.length} ${res.data.length === 1 ? 'cliente registrado' : 'clientes registrados'}` : ' '}</p>
        </div>
        <button type="button" className="btn btn-outline-dark" onClick={res.reload}>
          Actualizar
        </button>
      </div>

      <div className="admin-toolbar">
        <label className="admin-search">
          <Icon name="search" size={18} />
          <span className="sr-only">Buscar cliente</span>
          <input type="search" placeholder="Buscar por nombre, correo, celular o ciudad" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {res.status === 'loading' && <p className="muted">Cargando…</p>}
      {res.status === 'error' && <p className="notice bad">{res.error.message}</p>}
      {res.status === 'ok' && res.data.length === 0 && (
        <div className="empty">
          <Icon name="user" size={40} />
          <h3>Aún no hay clientes</h3>
          <p>Aparecen aquí cuando alguien crea su cuenta en la tienda.</p>
        </div>
      )}
      {list.length > 0 && (
        <div className="orders">
          {list.map((c) => (
            <article key={c.id} className={`card order-row ${open === c.id ? 'open' : ''}`}>
              <button type="button" className="order-sum cust-sum" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>
                <span>
                  <strong>{c.name}</strong>
                  <small className="muted cust-email">{c.email}</small>
                </span>
                <span>{c.phone || <span className="muted">Sin celular</span>}</span>
                <span className="muted">{[c.city, c.department].filter(Boolean).join(', ') || '—'}</span>
                <span>
                  {c.ordersCount} {c.ordersCount === 1 ? 'pedido' : 'pedidos'}
                </span>
                <span className="num">
                  <strong>{usd(c.paidTotalUSD)}</strong> <small className="muted">pagado</small>
                </span>
              </button>
              {open === c.id && <CustomerDetail c={c} />}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function CustomerDetail({ c }: { c: CustomerSummary }) {
  const orders = useAsync<PublicOrder[]>(() => api.admin.customerOrders(c.id), [c.id]);
  return (
    <div className="order-detail">
      <div>
        <h3>Datos</h3>
        <p>
          {c.name}
          {c.documentId ? ` · CC ${c.documentId}` : ''}
        </p>
        <p>
          <a href={`mailto:${c.email}`}>{c.email}</a>
          {c.phone && (
            <>
              {' · '}
              <a href={waTo(c.phone)} target="_blank" rel="noopener noreferrer">
                {c.phone}
              </a>
            </>
          )}
        </p>
        <p>{c.address || c.city ? [c.address, c.city, c.department].filter(Boolean).join(', ') : <span className="muted">Sin dirección guardada</span>}</p>
        <p className="muted">
          Cliente desde el {fmt(c.createdAt)} · {c.paidCount} {c.paidCount === 1 ? 'compra pagada' : 'compras pagadas'} · {c.cartItems}{' '}
          {c.cartItems === 1 ? 'producto' : 'productos'} en la bolsa
        </p>
      </div>
      <div>
        <h3>Pedidos</h3>
        {orders.status === 'loading' && <p className="muted">Cargando…</p>}
        {orders.status === 'error' && <p className="muted">{orders.error.message}</p>}
        {orders.status === 'ok' && orders.data.length === 0 && <p className="muted">Todavía no ha hecho pedidos.</p>}
        {orders.status === 'ok' && orders.data.length > 0 && (
          <ul className="cust-orders">
            {orders.data.map((o) => (
              <li key={o.id}>
                <span className="order-id">{o.id}</span>
                <span className="muted">{fmt(o.createdAt)}</span>
                <strong className="num">{usd(o.totalUSD)}</strong>
                <span className={`pill st-${o.status}`}>{ORDER_STATUS_LABEL[o.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
