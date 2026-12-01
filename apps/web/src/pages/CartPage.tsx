import { esCiudadDe, type Customer } from '@bryball/core';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Icon } from '../components/Icon';
import { BoldButton } from '../components/store/BoldButton';
import { PlaceFields } from '../components/PlaceFields';
import { ProductImage } from '../components/store/ProductImage';
import { waLink } from '../content/site';
import { usePageMeta } from '../hooks/usePageMeta';
import { api, ApiError, type BoldPayment } from '../lib/api';
import { cop, usd } from '../lib/format';
import { useAccount } from '../state/account';
import { useCart } from '../state/cart';
import { useSite } from '../state/site';

type Fields = Required<Customer>;
const EMPTY: Fields = { name: '', email: '', phone: '', documentId: '', department: '', city: '', address: '', notes: '' };

function validate(f: Fields) {
  const e: Partial<Record<keyof Fields, string>> = {};
  if (f.name.trim().length < 3) e.name = 'Escribe tu nombre completo.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Escribe un correo válido.';
  if (!/^[0-9+\s()-]{7,20}$/.test(f.phone.trim())) e.phone = 'Escribe un celular válido.';
  if (!f.department) e.department = 'Elige el departamento.';
  if (!esCiudadDe(f.department, f.city)) e.city = 'Elige la ciudad.';
  if (f.address.trim().length < 5) e.address = 'Escribe la dirección de entrega.';
  return e;
}

/** Bolsa + datos de entrega + pago con Bold. */
export function CartPage() {
  usePageMeta('Tu bolsa · BryBall');
  const { items, subtotal, setQty, remove, clear } = useCart();
  const { trm, paymentsEnabled } = useSite();
  const [f, setF] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});
  const [status, setStatus] = useState<'idle' | 'sending'>('idle');
  const [payment, setPayment] = useState<{ p: BoldPayment; orderId: string; amount: number } | null>(null);
  const [failure, setFailure] = useState('');
  const [registered, setRegistered] = useState<{ id: string; token: string } | null>(null);
  const sending = useRef(false);
  const { status: session, customer, setCustomer } = useAccount();

  // Con sesión iniciada, los datos de entrega se llenan desde la cuenta
  useEffect(() => {
    if (!customer) return;
    setF((p) => ({
      ...p,
      email: customer.email,
      name: p.name || customer.name,
      phone: p.phone || customer.phone,
      documentId: p.documentId || customer.documentId,
      ...(p.department || !esCiudadDe(customer.department, customer.city) ? {} : { department: customer.department, city: customer.city }),
      address: p.address || customer.address,
    }));
  }, [customer]);

  const set = (k: keyof Fields) => (e: { target: { value: string } }) => {
    setF((p) => ({ ...p, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
    if (payment) setPayment(null); // cambiar datos invalida el pago preparado
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    const errs = validate(f);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      document.getElementById(`co-${first}`)?.focus();
      return;
    }
    sending.current = true;
    setStatus('sending');
    setFailure('');
    try {
      const res = await api.checkout(
        items.map((i) => ({ productId: i.productId, size: i.size, qty: i.qty })),
        { ...f, name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), address: f.address.trim() },
      );
      try {
        sessionStorage.setItem(`bryball.order.${res.order.id}`, res.token);
      } catch {
        /* nada */
      }
      if (res.payment) setPayment({ p: res.payment, orderId: res.order.id, amount: res.payment.amount });
      else {
        // Pasarela aún sin configurar: el pedido queda registrado en la cuenta como pendiente de pago
        setRegistered({ id: res.order.id, token: res.token });
        clear();
        window.scrollTo({ top: 0 });
      }
      // Se guardan los datos de entrega en la cuenta para la próxima compra
      api.account
        .update({
          name: f.name.trim(),
          phone: f.phone.trim(),
          documentId: f.documentId.trim(),
          department: f.department,
          city: f.city,
          address: f.address.trim(),
        })
        .then(setCustomer)
        .catch(() => undefined);
    } catch (err) {
      setFailure(
        err instanceof ApiError
          ? err.status === 409
            ? `${err.message} Revisa las tallas o la cantidad en tu bolsa.`
            : err.message
          : 'No pudimos conectarnos. Revisa tu conexión e intenta otra vez.',
      );
    } finally {
      sending.current = false;
      setStatus('idle');
    }
  }

  if (registered) {
    const wa = waLink(`Hola BryBall, acabo de hacer el pedido ${registered.id} en la tienda y quiero pagarlo.`);
    return (
      <div className="wrap notfound">
        <Icon name="check" size={48} />
        <h1>Pedido registrado</h1>
        <p>
          Tu pedido <strong>{registered.id}</strong> quedó guardado en tu cuenta como pendiente de pago. El pago en línea se está activando: escríbenos por
          WhatsApp y te enviamos el enlace para pagar.
        </p>
        <div className="row-btns">
          {wa && (
            <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={20} /> Escribir por WhatsApp
            </a>
          )}
          <Link className="btn btn-outline-dark" to="/cuenta">
            Ver mis pedidos
          </Link>
        </div>
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="wrap notfound">
        <Icon name="bag" size={48} />
        <h1>Tu bolsa está vacía</h1>
        <p>Explora la tienda o cotiza un producto de Estados Unidos.</p>
        <div className="row-btns">
          <Link className="btn btn-red" to="/tienda">
            Ir a la tienda
          </Link>
        </div>
      </div>
    );
  }

  const field = (k: keyof Fields, label: string, opts: { type?: string; auto?: string; required?: boolean; wide?: boolean; mode?: 'tel' | 'email' } = {}) => (
    <div className={`field ${opts.wide ? 'wide' : ''} ${errors[k] ? 'has-error' : ''}`}>
      <label htmlFor={`co-${k}`}>
        {label} {opts.required !== false && <span className="req">*</span>}
      </label>
      <input
        id={`co-${k}`}
        type={opts.type ?? 'text'}
        inputMode={opts.mode}
        autoComplete={opts.auto}
        value={f[k]}
        onChange={set(k)}
        aria-invalid={!!errors[k] || undefined}
        aria-describedby={errors[k] ? `co-${k}-err` : undefined}
        maxLength={k === 'address' ? 160 : 100}
      />
      {errors[k] && (
        <span className="err" id={`co-${k}-err`}>
          {errors[k]}
        </span>
      )}
    </div>
  );

  return (
    <div className="wrap checkout">
      <h1>Tu bolsa</h1>
      <div className="checkout-grid">
        <div className="checkout-main">
          <ul className="cart-list" aria-label="Productos en la bolsa">
            {items.map((i) => (
              <li key={`${i.productId}-${i.size}`}>
                <Link to={`/producto/${i.slug}`} className="cart-thumb">
                  <ProductImage src={i.image} alt={i.name} />
                </Link>
                <div className="cart-info">
                  <span className="pcard-brand">{i.brand}</span>
                  <Link to={`/producto/${i.slug}`} className="cart-name">
                    {i.name}
                  </Link>
                  <span className="muted">Talla {i.size}</span>
                  <div className="qty">
                    <button type="button" aria-label="Quitar una unidad" onClick={() => setQty(i.productId, i.size, i.qty - 1)} disabled={!!payment}>
                      −
                    </button>
                    <span className="num">{i.qty}</span>
                    <button
                      type="button"
                      aria-label="Agregar una unidad"
                      disabled={i.qty >= i.maxStock || !!payment}
                      onClick={() => setQty(i.productId, i.size, i.qty + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="cart-right">
                  <strong className="num">{usd(i.priceUSD * i.qty)}</strong>
                  <button type="button" className="link-btn" onClick={() => remove(i.productId, i.size)} disabled={!!payment}>
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {session !== 'in' ? (
            <div className="card co-form login-gate">
              <Icon name="user" size={30} />
              <h2>Inicia sesión para pagar</h2>
              <p className="muted">Tu compra queda guardada en tu cuenta y ahí puedes ver el estado de tus pedidos. Tu bolsa no se pierde.</p>
              <div className="row-btns">
                <Link className="btn btn-red" to="/ingresar?volver=/bolsa">
                  Iniciar sesión
                </Link>
                <Link className="btn btn-outline-dark" to="/ingresar?modo=registro&volver=/bolsa">
                  Crear cuenta
                </Link>
              </div>
            </div>
          ) : (
            <form className="card co-form" onSubmit={onSubmit} noValidate aria-labelledby="co-title">
              <h2 id="co-title">Datos de entrega</h2>
              <div className="co-grid">
                {field('name', 'Nombre completo', { auto: 'name' })}
                <div className="field">
                  <label htmlFor="co-email">Correo de tu cuenta</label>
                  <input id="co-email" type="email" value={f.email} readOnly />
                </div>
                {field('phone', 'Celular', { type: 'tel', auto: 'tel', mode: 'tel' })}
                {field('documentId', 'Cédula', { required: false })}
                <PlaceFields
                  idPrefix="co"
                  department={f.department}
                  city={f.city}
                  errors={{ department: errors.department, city: errors.city }}
                  onChange={(department, city) => {
                    setF((p) => ({ ...p, department, city }));
                    setErrors((x) => ({ ...x, department: undefined, city: undefined }));
                    setPayment(null);
                  }}
                />
                {field('address', 'Dirección', { auto: 'street-address', wide: true })}
                <div className="field wide">
                  <label htmlFor="co-notes">Indicaciones para la entrega</label>
                  <textarea id="co-notes" rows={2} maxLength={500} value={f.notes} onChange={set('notes')} />
                </div>
              </div>

              {failure && (
                <div className="notice bad" role="alert">
                  <Icon name="alert" size={20} />
                  <p>{failure}</p>
                </div>
              )}

              <div className="pay-section">
                <h3>Pago</h3>
                <p className="muted">
                  {paymentsEnabled
                    ? 'Pagas en pesos colombianos en la pasarela segura de Bold.'
                    : 'El pago en línea se está activando. Al oprimir «Pagar pedido» tu pedido queda registrado y te enviamos el enlace de pago por WhatsApp.'}
                </p>
              </div>

              {payment ? (
                <div className="pay-ready">
                  <p>
                    Pedido <strong>{payment.orderId}</strong> listo. Vas a pagar <strong className="num">{cop(payment.amount)}</strong> en la pasarela segura de
                    Bold.
                  </p>
                  <BoldButton payment={payment.p} customer={{ email: f.email.trim(), fullName: f.name.trim(), phone: f.phone.trim() }} />
                  <button type="button" className="link-btn" onClick={() => setPayment(null)}>
                    Cambiar mis datos
                  </button>
                </div>
              ) : (
                <button type="submit" className="btn btn-red co-submit" disabled={status === 'sending'}>
                  {status === 'sending' ? (
                    <>
                      <span className="spinner" aria-hidden="true" /> {paymentsEnabled ? 'Preparando el pago…' : 'Registrando tu pedido…'}
                    </>
                  ) : (
                    <>
                      <Icon name="lock" size={18} /> Pagar pedido · {usd(subtotal)}
                    </>
                  )}
                </button>
              )}
            </form>
          )}
        </div>

        <aside className="card summary" aria-label="Resumen del pedido">
          <h2>Resumen</h2>
          <div className="sum-line">
            <span>Productos ({items.reduce((s, i) => s + i.qty, 0)})</span>
            <span className="num">{usd(subtotal)}</span>
          </div>
          <div className="sum-line total">
            <span>Total</span>
            <strong className="num">{usd(subtotal)}</strong>
          </div>
          <p className="sum-cop">
            Pagas el equivalente en pesos: aprox. <strong className="num">{cop(Math.round(subtotal * trm))}</strong> (TRM {cop(trm)}).
          </p>
          <ul className="sum-notes">
            <li>
              <Icon name="lock" size={16} /> Pago procesado por Bold. No guardamos datos de tu tarjeta.
            </li>
            <li>
              <Icon name="chat" size={16} /> Después del pago te escribimos para coordinar la entrega.
            </li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
