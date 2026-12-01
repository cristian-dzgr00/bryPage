import { TAX_RULES, usd, type Quote } from '@bryball/core';
import type { ReactNode } from 'react';
import { useTweened } from './fx';
import { Icon } from './Icon';

/** Resultado de la cotización estimada, con desglose y reglas de la DIAN aplicadas. */
export function QuoteReceipt({ quote }: { quote: Quote }) {
  const { totals, service, shipping, taxes, input } = quote;
  const blocked = quote.status === 'blocked';
  const shown = useTweened(totals.totalUSD);

  return (
    <aside className="receipt" aria-live="polite" aria-label="Resultado de la cotización estimada">
      <div className="receipt-head">
        <span>Cotización estimada</span>
        <span className="route">MIA → COL</span>
      </div>

      <div className={`receipt-total ${blocked ? 'is-blocked' : ''}`}>
        <span className="label">Total puesto en Colombia</span>
        <strong className="num">{usd(shown)}</strong>
        <span className="sub">Producto + tarifa + envío + impuestos</span>
      </div>

      <div className="receipt-body">
        <ThresholdMeter value={input.productUSD} />

        {taxes.blocked.length > 0 && (
          <div className="notice bad" role="alert">
            <Icon name="alert" size={20} />
            <div>
              <strong>No se puede enviar así por courier</strong>
              <ul>
                {taxes.blocked.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <dl className="lines">
          <Group title="Producto" total={totals.productUSD}>
            <Line label="Valor de la compra" amount={input.productUSD} />
          </Group>
          <Group title="Tarifa BryBall" total={service.total}>
            {service.lines.map((l) => (
              <Line key={l.label} label={l.label} amount={l.amount} />
            ))}
          </Group>
          <Group title="Envío a Colombia" total={shipping.total}>
            <Line label={`Flete ${shipping.billableLb} lb`} amount={shipping.freight} />
            <Line label="Seguro (2%)" amount={shipping.insurance} />
          </Group>
          <Group title="Impuestos DIAN" total={taxes.total}>
            {[taxes.duty, taxes.iva].map((t) => (
              <div key={t.code} className="tax">
                <div className="line">
                  <dt>
                    <span className={`pill ${t.amount === 0 ? 'zero' : ''}`}>{t.label}</span>
                  </dt>
                  <dd className="num">{usd(t.amount)}</dd>
                </div>
                <p>{t.explanation}</p>
              </div>
            ))}
          </Group>
        </dl>

        {taxes.warnings.length > 0 && (
          <div className="notice warn">
            <Icon name="alert" size={20} />
            <div>
              {taxes.warnings.map((w) => (
                <p key={w}>{w}</p>
              ))}
            </div>
          </div>
        )}

        <a className="btn btn-red receipt-cta" href="#solicitud">
          Quiero importar este producto <Icon name="arrow" className="arrow" />
        </a>
        <p className="fine">Valores estimados en dólares. El total final depende del peso real y de la liquidación del courier.</p>
      </div>
    </aside>
  );
}

function Group({ title, total, children }: { title: string; total: number; children: ReactNode }) {
  return (
    <div className="group">
      <div className="group-head">
        <dt>{title}</dt>
        <dd className="num">{usd(total)}</dd>
      </div>
      {children}
    </div>
  );
}

function Line({ label, amount }: { label: string; amount: number }) {
  return (
    <div className="line">
      <dt>{label}</dt>
      <dd className="num">{usd(amount)}</dd>
    </div>
  );
}

/** Ubica la compra frente a los umbrales de la DIAN: USD 200 (impuestos) y USD 2.000 (tope courier). */
function ThresholdMeter({ value }: { value: number }) {
  const L = TAX_RULES.dutyFreeLimitFOB;
  const max = TAX_RULES.courierMaxFOB;
  const pos = value <= L ? (value / L) * 40 : 40 + ((Math.min(value, max) - L) / (max - L)) * 60;
  const zone = value <= L ? 'free' : value <= max ? 'taxed' : 'over';
  return (
    <div className={`meter ${zone}`}>
      <div className="meter-track">
        <span className="seg free" />
        <span className="seg taxed" />
        <span className="marker" style={{ left: `${pos}%` }} />
      </div>
      <div className="meter-labels">
        <span>USD 0</span>
        <span className="mid">USD {L}</span>
        <span>USD {max.toLocaleString('es-CO')}</span>
      </div>
      <p className="meter-caption">
        {zone === 'free' && 'Sin arancel y sin IVA para uso personal desde EE. UU.'}
        {zone === 'taxed' && 'Arancel 10% + IVA 19%.'}
        {zone === 'over' && 'Supera el tope de USD 2.000 por envío courier.'}
      </p>
    </div>
  );
}
