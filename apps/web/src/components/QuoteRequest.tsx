import { usd, type Quote, type QuoteInput } from '@bryball/core';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SITE, waLink } from '../content/site';
import { api, ApiError, type LeadPayload } from '../lib/api';
import { Icon } from './Icon';

export interface Prefill {
  store?: string;
  productType?: string;
  /** Cambia en cada selección para volver a aplicar el prefill aunque el valor se repita. */
  nonce: number;
}

interface Fields {
  name: string;
  contact: string;
  productUrl: string;
  productName: string;
  store: string;
  refPrice: string;
  quantity: string;
  size: string;
  color: string;
  variant: string;
  notes: string;
}

const EMPTY: Fields = { name: '', contact: '', productUrl: '', productName: '', store: '', refPrice: '', quantity: '1', size: '', color: '', variant: '', notes: '' };

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'ready'; waUrl: string | null; ref?: string; saved: boolean };

const isUrl = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

function validate(f: Fields): Partial<Record<keyof Fields, string>> {
  const e: Partial<Record<keyof Fields, string>> = {};
  if (f.name.trim().length < 2) e.name = 'Escribe tu nombre.';
  if (!f.productUrl.trim() && !f.productName.trim()) e.productUrl = 'Agrega el enlace o el nombre del producto.';
  if (f.productUrl.trim() && !isUrl(f.productUrl.trim())) e.productUrl = 'El enlace debe empezar por https://';
  if (f.refPrice && !(Number(f.refPrice) > 0)) e.refPrice = 'Escribe un valor mayor que 0.';
  if (f.quantity && !(Number.isInteger(Number(f.quantity)) && Number(f.quantity) >= 1)) e.quantity = 'Mínimo 1 unidad.';
  return e;
}

/** Arma el mensaje de WhatsApp con los datos ordenados. */
function buildMessage(f: Fields, quote: Quote | null, ref?: string): string {
  const line = (label: string, v: string) => `${label}: ${v.trim() || '—'}`;
  return [
    'Hola BryBall, quiero solicitar una cotización para importar este producto.',
    '',
    line('Nombre', f.name),
    line('Producto', f.productName),
    line('Enlace', f.productUrl),
    line('Tienda', f.store),
    line('Precio de referencia', f.refPrice ? `USD ${f.refPrice}` : ''),
    line('Cantidad', f.quantity),
    line('Talla', f.size),
    line('Color', f.color),
    line('Variante', f.variant),
    line('Comentarios', f.notes),
    ...(quote ? ['', `Estimado de la página: ${usd(quote.totals.totalUSD)} (tarifa ${usd(quote.service.total)}, impuestos ${usd(quote.taxes.total)})`] : []),
    ...(ref ? [`Referencia: ${ref}`] : []),
  ].join('\n');
}

export function QuoteRequest({ input, quote, prefill }: { input: QuoteInput; quote: Quote; prefill: Prefill }) {
  const [f, setF] = useState<Fields>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({});
  const [attach, setAttach] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const sending = useRef(false);
  const touchedPrice = useRef(false);

  // Precio de referencia y cantidad siguen al estimador mientras el usuario no los cambie
  useEffect(() => {
    if (!touchedPrice.current) setF((p) => ({ ...p, refPrice: input.productUSD ? String(input.productUSD) : '' }));
  }, [input.productUSD]);
  useEffect(() => setF((p) => ({ ...p, quantity: String(input.units) })), [input.units]);

  // Tienda o tipo elegidos en otras secciones
  useEffect(() => {
    if (!prefill.nonce) return;
    setF((p) => ({
      ...p,
      store: prefill.store ?? p.store,
      productName: prefill.productType && !p.productName ? `${prefill.productType}: ` : p.productName,
    }));
  }, [prefill]);

  const set = (k: keyof Fields) => (e: { target: { value: string } }) => {
    if (k === 'refPrice') touchedPrice.current = true;
    setF((p) => ({ ...p, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return; // evita envíos duplicados
    const errs = validate(f);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      document.getElementById(`rq-${first}`)?.focus();
      return;
    }
    sending.current = true;
    setStatus({ kind: 'sending' });

    const payload: LeadPayload = {
      name: f.name.trim(),
      contact: f.contact.trim(),
      productUrl: f.productUrl.trim(),
      productName: f.productName.trim(),
      store: f.store.trim(),
      refPrice: f.refPrice ? Number(f.refPrice) : undefined,
      quantity: f.quantity ? Number(f.quantity) : undefined,
      size: f.size.trim(),
      color: f.color.trim(),
      variant: f.variant.trim(),
      notes: f.notes.trim(),
      quote: attach ? input : undefined,
    };

    let ref: string | undefined;
    let saved = false;
    try {
      const res = await api.createLead(payload);
      ref = res.id.slice(0, 8);
      saved = true;
    } catch (err) {
      // Sin servidor (p. ej. vista previa estática) se sigue por WhatsApp; un 400 sí se muestra
      if (err instanceof ApiError && err.status === 400) {
        setErrors({ productUrl: err.message });
        setStatus({ kind: 'idle' });
        sending.current = false;
        return;
      }
    }
    setStatus({ kind: 'ready', waUrl: waLink(buildMessage(f, attach ? quote : null, ref)), ref, saved });
    sending.current = false;
  }

  if (status.kind === 'ready') {
    return (
      <div className="request card done" id="solicitud" role="status">
        <span className="done-icon">
          <Icon name="check" size={30} />
        </span>
        <h3>Tu solicitud está lista para enviar</h3>
        <p>
          {status.saved ? `La guardamos con la referencia ${status.ref}. ` : ''}
          Para que la recibamos, envíala por WhatsApp: el mensaje ya va con todos los datos.
        </p>
        {status.waUrl ? (
          <a className="btn btn-wa" href={status.waUrl} target="_blank" rel="noopener noreferrer">
            <Icon name="whatsapp" size={20} /> Enviar por WhatsApp
          </a>
        ) : (
          <p className="notice warn">Falta configurar el número de WhatsApp de BryBall en content/site.ts.</p>
        )}
        <button type="button" className="link-btn" onClick={() => setStatus({ kind: 'idle' })}>
          Editar la solicitud
        </button>
      </div>
    );
  }

  const field = (k: keyof Fields, label: string, opts: { type?: string; required?: boolean; placeholder?: string; wide?: boolean; inputMode?: 'decimal' | 'numeric' | 'url' | 'tel' } = {}) => (
    <div className={`field ${opts.wide ? 'wide' : ''} ${errors[k] ? 'has-error' : ''}`}>
      <label htmlFor={`rq-${k}`}>
        {label} {opts.required && <span className="req" aria-hidden="true">*</span>}
      </label>
      <input
        id={`rq-${k}`}
        type={opts.type ?? 'text'}
        inputMode={opts.inputMode}
        value={f[k]}
        onChange={set(k)}
        placeholder={opts.placeholder}
        aria-required={opts.required || undefined}
        aria-invalid={!!errors[k] || undefined}
        aria-describedby={errors[k] ? `rq-${k}-err` : undefined}
        maxLength={k === 'productUrl' ? 500 : 120}
      />
      {errors[k] && (
        <span className="err" id={`rq-${k}-err`}>
          {errors[k]}
        </span>
      )}
    </div>
  );

  return (
    <form className="request card" id="solicitud" onSubmit={onSubmit} noValidate data-reveal>
      <div className="request-head">
        <div className="step-label">
          <span>2</span> Envía tu solicitud
        </div>
        <p>
          Los campos con <span className="req">*</span> son obligatorios. Te respondemos por WhatsApp{SITE.whatsappDisplay ? ` (${SITE.whatsappDisplay})` : ''}.
        </p>
      </div>

      <div className="request-grid">
        {field('name', 'Tu nombre', { required: true })}
        {field('contact', 'Tu WhatsApp o correo', { placeholder: 'Opcional', inputMode: 'tel' })}
        {field('productUrl', 'Enlace del producto', { required: true, type: 'url', inputMode: 'url', placeholder: 'https://www.nike.com/…', wide: true })}
        {field('productName', 'Nombre del producto', { placeholder: 'Si no tienes el enlace' })}
        {field('store', 'Tienda o página', { placeholder: 'Nike, Amazon…' })}
        {field('refPrice', 'Precio de referencia (USD)', { type: 'number', inputMode: 'decimal' })}
        {field('quantity', 'Cantidad', { type: 'number', inputMode: 'numeric' })}
        {field('size', 'Talla', { placeholder: 'Ej. 9.5 US' })}
        {field('color', 'Color')}
        {field('variant', 'Variante', { placeholder: 'Modelo, capacidad, edición…' })}
        <div className="field wide">
          <label htmlFor="rq-notes">Comentarios</label>
          <textarea id="rq-notes" rows={3} value={f.notes} onChange={set('notes')} maxLength={1000} />
        </div>
      </div>

      <div className="request-foot">
        <label className="check">
          <input type="checkbox" checked={attach} onChange={(e) => setAttach(e.target.checked)} />
          Incluir el estimado de arriba ({usd(quote.totals.totalUSD)})
        </label>
        <button className="btn btn-red" type="submit" disabled={status.kind === 'sending'}>
          {status.kind === 'sending' ? (
            <>
              <span className="spinner" aria-hidden="true" /> Preparando…
            </>
          ) : (
            <>
              Solicitar cotización <Icon name="arrow" className="arrow" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
