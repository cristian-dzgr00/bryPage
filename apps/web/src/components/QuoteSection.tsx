import { CATEGORIES, type Category, type QuoteInput } from '@bryball/core';
import type { ChangeEvent } from 'react';
import type { QuoteState } from '../hooks/useQuote';
import { SplitTitle } from './fx';
import { QuoteReceipt } from './QuoteReceipt';
import { QuoteRequest, type Prefill } from './QuoteRequest';
import './Quote.css';

/** Cotizador: 1) estima el costo total; 2) envía la solicitud con los datos del producto. */
export function QuoteSection({ state, prefill }: { state: QuoteState; prefill: Prefill }) {
  const { input, set, result } = state;
  const num = (key: keyof QuoteInput) => (e: ChangeEvent<HTMLInputElement>) =>
    set(key, (e.target.value === '' ? 0 : Number(e.target.value)) as never);

  return (
    <section className="band alt quote" id="cotizar" aria-labelledby="quote-title">
      <div className="wrap">
        <div className="section-head">
          <span className="kicker" data-reveal>
            Cotizador de importaciones
          </span>
          <SplitTitle id="quote-title" text="Calcula cuánto te cuesta traerlo" />
          <p data-reveal>Ajusta los datos y mira el total al instante. Luego envíanos la solicitud y te confirmamos el precio final.</p>
        </div>

        <div className="quote-grid">
          <form className="calc card" onSubmit={(e) => e.preventDefault()} aria-label="Datos para estimar el costo" data-reveal="left">
            <div className="step-label">
              <span>1</span> Estima el costo
            </div>

            <div className="field wide">
              <label htmlFor="productUSD">Valor del producto en la tienda (USD)</label>
              <div className="money">
                <span aria-hidden="true">USD</span>
                <input id="productUSD" type="number" inputMode="decimal" min={0} step="0.01" value={input.productUSD || ''} onChange={num('productUSD')} />
              </div>
              <input
                className="range"
                aria-label="Ajustar valor del producto"
                type="range"
                min={0}
                max={2500}
                step={5}
                value={Math.min(input.productUSD, 2500)}
                onChange={num('productUSD')}
              />
              <small>Con el impuesto de venta de EE. UU. si lo cobran, sin envío.</small>
            </div>

            <div className="field wide">
              <label htmlFor="category">Tipo de producto</label>
              <select id="category" value={input.category} onChange={(e) => set('category', e.target.value as Category)}>
                {Object.entries(CATEGORIES).map(([k, c]) => (
                  <option key={k} value={k}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <Stepper id="units" label="Unidades" value={input.units} min={1} onChange={(v) => set('units', v)} />
            <Stepper id="stores" label="Tiendas distintas" value={input.stores} min={1} onChange={(v) => set('stores', v)} />

            <div className="field">
              <label htmlFor="weightLb">Peso estimado (lb)</label>
              <input id="weightLb" type="number" inputMode="decimal" min={0.1} step="0.5" value={input.weightLb || ''} onChange={num('weightLb')} />
            </div>
            <p className="field hint">
              ¿No sabes el peso? Unos tenis pesan cerca de 4 lb con la caja; un celular, 1 lb.
            </p>
          </form>

          <div className="receipt-col" data-reveal="right">
            <QuoteReceipt quote={result} />
          </div>
        </div>

        <QuoteRequest input={input} quote={result} prefill={prefill} />
      </div>
    </section>
  );
}

function Stepper({ id, label, value, min, onChange }: { id: string; label: string; value: number; min: number; onChange: (v: number) => void }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        <button type="button" aria-label={`Menos ${label.toLowerCase()}`} onClick={() => onChange(Math.max(min, value - 1))}>
          −
        </button>
        <input id={id} type="number" inputMode="numeric" min={min} value={value} onChange={(e) => onChange(Math.max(min, Math.round(Number(e.target.value) || min)))} />
        <button type="button" aria-label={`Más ${label.toLowerCase()}`} onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}
