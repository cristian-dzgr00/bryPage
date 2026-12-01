import { ORDER_STATUS_LABEL } from '@bryball/core';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { Icon } from '../components/Icon';
import { waLink } from '../content/site';
import { usePageMeta } from '../hooks/usePageMeta';
import { api, ApiError, type PublicOrder } from '../lib/api';
import { cop, usd } from '../lib/format';
import { useCart } from '../state/cart';

/** Estado del pedido al volver de Bold. Mientras está pendiente se consulta cada 5 s (máx. 3 min). */
export function OrderPage() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('t') ?? (() => {
    try {
      return sessionStorage.getItem(`bryball.order.${id}`) ?? '';
    } catch {
      return '';
    }
  })();
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [error, setError] = useState('');
  const { clear } = useCart();
  usePageMeta(`Pedido ${id} · BryBall`);

  useEffect(() => {
    let alive = true;
    let tries = 0;
    let timer = 0;
    const load = async () => {
      try {
        const o = await api.order(id, token);
        if (!alive) return;
        setOrder(o);
        if (o.status === 'pending' && tries++ < 36) timer = window.setTimeout(load, 5000);
      } catch (err) {
        if (alive) setError(err instanceof ApiError && err.status === 404 ? 'No encontramos este pedido.' : 'No pudimos consultar el pedido. Recarga la página.');
      }
    };
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [id, token]);

  useEffect(() => {
    if (order?.status === 'paid') clear();
  }, [order?.status, clear]);

  if (error)
    return (
      <div className="wrap notfound">
        <Icon name="alert" size={44} />
        <h1>{error}</h1>
        <Link className="btn btn-red" to="/tienda">
          Ir a la tienda
        </Link>
      </div>
    );
  if (!order)
    return (
      <div className="wrap notfound" aria-busy="true">
        <span className="spinner dark" aria-hidden="true" />
        <p>Consultando tu pedido…</p>
      </div>
    );

  const wa = waLink(`Hola BryBall, escribo por mi pedido ${order.id}.`);
  const tone = order.status === 'paid' ? 'ok' : order.status === 'pending' ? 'wait' : 'bad';

  return (
    <div className="wrap order">
      <div className={`order-hero ${tone}`}>
        <span className="order-icon">
          <Icon name={tone === 'ok' ? 'check' : tone === 'wait' ? 'receipt' : 'alert'} size={34} />
        </span>
        <div>
          <span className="muted">Pedido {order.id}</span>
          <h1>{tone === 'ok' ? '¡Gracias! Tu pago fue aprobado' : ORDER_STATUS_LABEL[order.status]}</h1>
          <p>
            {tone === 'ok' && `Te escribiremos a ${order.customer.phone} para coordinar la entrega en ${order.customer.city}.`}
            {tone === 'wait' && 'Estamos esperando la confirmación de Bold. Esta página se actualiza sola.'}
            {tone === 'bad' && 'No se cobró este pedido. Puedes intentarlo de nuevo desde tu bolsa o escribirnos.'}
          </p>
        </div>
      </div>

      <div className="order-grid">
        <ul className="cart-list" aria-label="Productos del pedido">
          {order.items.map((i) => (
            <li key={`${i.productId}-${i.size}`}>
              <div className="cart-info">
                <span className="pcard-brand">{i.brand}</span>
                <span className="cart-name">{i.name}</span>
                <span className="muted">
                  Talla {i.size} · {i.qty} {i.qty === 1 ? 'unidad' : 'unidades'}
                </span>
              </div>
              <div className="cart-right">
                <strong className="num">{usd(i.unitUSD * i.qty)}</strong>
              </div>
            </li>
          ))}
        </ul>
        <aside className="card summary">
          <div className="sum-line total">
            <span>Total</span>
            <strong className="num">{usd(order.totalUSD)}</strong>
          </div>
          <p className="sum-cop">
            Cobrado en pesos: <strong className="num">{cop(order.amountCOP)}</strong>
          </p>
          {order.paymentMethod && <p className="muted">Medio de pago: {order.paymentMethod}</p>}
          <div className="row-btns">
            {tone === 'bad' && (
              <Link className="btn btn-red" to="/bolsa">
                Volver a la bolsa
              </Link>
            )}
            {wa && (
              <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
                <Icon name="whatsapp" size={20} /> Escribir por WhatsApp
              </a>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
