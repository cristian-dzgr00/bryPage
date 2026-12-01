import { esCiudadDe, ORDER_STATUS_LABEL } from '@bryball/core';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { Icon } from '../components/Icon';
import { PlaceFields } from '../components/PlaceFields';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { api, ApiError } from '../lib/api';
import { cop, usd } from '../lib/format';
import { useAccount } from '../state/account';

/** Cuenta del cliente: sus pedidos y sus datos de entrega. */
export function AccountPage() {
  usePageMeta('Mi cuenta · BryBall');
  const { status, customer, logout, setCustomer } = useAccount();
  const orders = useAsync(() => (status === 'in' ? api.account.orders() : Promise.resolve([])), [status]);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [place, setPlace] = useState({ department: '', city: '' });

  useEffect(() => {
    setSaved('');
    // Solo se precarga si la ciudad guardada es de la lista (cuentas anteriores tenían ciudad libre)
    setPlace(
      customer && esCiudadDe(customer.department, customer.city) ? { department: customer.department, city: customer.city } : { department: '', city: '' },
    );
  }, [customer?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'checking') return <p className="wrap auth muted">Cargando…</p>;
  if (status === 'out' || !customer) return <Navigate to="/ingresar?volver=/cuenta" replace />;

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v = (k: string) => String(fd.get(k) ?? '').trim();
    setError('');
    setSaved('');
    if (v('name').length < 3) return setError('Escribe tu nombre completo.');
    if (v('phone') && !/^[0-9+\s()-]{7,20}$/.test(v('phone'))) return setError('Escribe un celular válido.');
    if (place.department && !place.city) return setError('Elige la ciudad.');
    setSaving(true);
    try {
      setCustomer(
        await api.account.update({
          name: v('name'),
          phone: v('phone'),
          documentId: v('documentId'),
          department: place.department,
          city: place.city,
          address: v('address'),
        }),
      );
      setSaved('Datos guardados. Los usaremos para llenar tus próximos pedidos.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="wrap account">
      <div className="account-head">
        <div>
          <span className="kicker">Mi cuenta</span>
          <h1>Hola, {customer.name.split(' ')[0]}</h1>
          <p className="muted">{customer.email}</p>
        </div>
        <button type="button" className="btn btn-outline-dark" onClick={logout}>
          <Icon name="logout" size={18} /> Cerrar sesión
        </button>
      </div>

      <div className="account-grid">
        <section aria-labelledby="my-orders">
          <h2 id="my-orders">Mis pedidos</h2>
          {orders.status === 'loading' && <p className="muted">Cargando pedidos…</p>}
          {orders.status === 'error' && <p className="notice bad">{orders.error.message}</p>}
          {orders.status === 'ok' && orders.data.length === 0 && (
            <div className="card account-empty">
              <Icon name="bag" size={32} />
              <p>Aún no tienes compras.</p>
              <Link className="btn btn-red" to="/tienda">
                Ir a la tienda
              </Link>
            </div>
          )}
          {orders.status === 'ok' && orders.data.length > 0 && (
            <ul className="my-orders">
              {orders.data.map((o) => (
                <li key={o.id} className="card">
                  <div className="my-order-top">
                    <div>
                      <strong className="order-id">{o.id}</strong>
                      <small className="muted">{new Date(o.createdAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })}</small>
                    </div>
                    <span className={`pill st-${o.status}`}>{ORDER_STATUS_LABEL[o.status]}</span>
                  </div>
                  <p className="muted">{o.items.map((i) => `${i.name} (talla ${i.size}) × ${i.qty}`).join(' · ')}</p>
                  <div className="my-order-bottom">
                    <span className="num">
                      <strong>{usd(o.totalUSD)}</strong> <small className="muted">· {cop(o.amountCOP)}</small>
                    </span>
                    <Link className="link-btn" to={`/pedido/${o.id}?t=${encodeURIComponent(o.token)}`}>
                      Ver detalle
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="my-data">
          <h2 id="my-data">Datos de entrega</h2>
          <form className="card co-form" onSubmit={save} noValidate>
            <div className="field">
              <label htmlFor="ac-name">Nombre completo</label>
              <input id="ac-name" name="name" defaultValue={customer.name} autoComplete="name" maxLength={100} />
            </div>
            <div className="field">
              <label htmlFor="ac-phone">Celular</label>
              <input id="ac-phone" name="phone" type="tel" defaultValue={customer.phone} autoComplete="tel" maxLength={20} />
            </div>
            <div className="field">
              <label htmlFor="ac-doc">Cédula</label>
              <input id="ac-doc" name="documentId" defaultValue={customer.documentId} maxLength={20} />
            </div>
            <div className="place-row">
              <PlaceFields
                idPrefix="ac"
                department={place.department}
                city={place.city}
                required={false}
                onChange={(department, city) => setPlace({ department, city })}
              />
            </div>
            <div className="field">
              <label htmlFor="ac-address">Dirección</label>
              <input id="ac-address" name="address" defaultValue={customer.address} autoComplete="street-address" maxLength={160} />
            </div>
            {error && (
              <div className="notice bad" role="alert">
                <Icon name="alert" size={20} />
                <p>{error}</p>
              </div>
            )}
            {saved && (
              <div className="notice ok" role="status">
                <Icon name="check" size={20} />
                <p>{saved}</p>
              </div>
            )}
            <button type="submit" className="btn btn-dark" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar datos'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
