import { TAX_RULES as R, uvtToUSD } from '@bryball/core';
import type { CSSProperties } from 'react';
import { SplitTitle } from './fx';
import { Icon } from './Icon';
import './TaxGuide.css';

const L = R.dutyFreeLimitFOB;
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`.replace('.', ',');
const BOTH = (1 + R.dutyRate) * (1 + R.ivaRate) - 1; // arancel + IVA sobre el arancel

const rows = (trm: number) => [
  { when: `Hasta USD ${L}`, note: 'Uso personal, máximo 5 unidades', duty: '0%', iva: '0%', total: 'USD 0', dt: 'ok', it: 'ok', tt: 'ok' },
  { when: `Hasta USD ${L}`, note: '6 o más unidades, o para revender', duty: '0%', iva: '19%', total: '19%', dt: 'ok', it: 'tax', tt: 'tax' },
  { when: `Más de USD ${L} y hasta USD ${R.courierMaxFOB.toLocaleString('es-CO')}`, note: 'Cualquier producto', duty: '10%', iva: '19%', total: `≈ ${pct(BOTH)}`, dt: 'tax', it: 'tax', tt: 'tax' },
  { when: `Celular o tablet de USD ${L} a ${uvtToUSD(R.phoneUvtLimit, R.uvt, trm)}`, note: `Hasta ${R.phoneUvtLimit} UVT, excluido de IVA`, duty: '10%', iva: '0%', total: '10%', dt: 'tax', it: 'ok', tt: 'tax' },
  { when: `Computador de USD ${L} a ${uvtToUSD(R.computerUvtLimit, R.uvt, trm)}`, note: `Hasta ${R.computerUvtLimit} UVT, excluido de IVA`, duty: '10%', iva: '0%', total: '10%', dt: 'tax', it: 'ok', tt: 'tax' },
];

const SOURCES = [
  { label: 'DIAN: tráfico postal y envíos urgentes', href: 'https://www.dian.gov.co/Viajeros-y-Servicios-aduaneros/Paginas/Modalidad-de-trafico-postal-y-envios-urgentes.aspx' },
  { label: 'DIAN: Concepto 1470 de 2026', href: 'https://normograma.dian.gov.co/dian/compilacion/docs/oficio_dian_1470_2026.htm' },
  { label: 'Corte Constitucional: Sentencia C-079 de 2026', href: 'https://www.corteconstitucional.gov.co/relatoria/2026/C-079-26.htm' },
];

export function TaxGuide({ trm }: { trm: number }) {
  return (
    <section className="band taxes" id="impuestos" aria-labelledby="tax-title">
      <div className="wrap tax-layout">
        <div className="tax-aside">
          <div className="section-head">
            <span className="kicker" data-reveal>
              Impuestos
            </span>
            <SplitTitle id="tax-title" text="Lo que cobra la DIAN al traer tu compra" />
            <p data-reveal>Según el valor del producto, sin contar el envío. Reglas para compras desde Estados Unidos revisadas el 1 de diciembre de 2026.</p>
          </div>
          <div className="tax-highlight" data-reveal>
            <span className="big num">USD {L}</span>
            <p>es el límite para traer tu compra sin arancel ni IVA, si es para uso personal y de máximo 5 unidades.</p>
          </div>
        </div>

        <div className="tax-main">
          <div className="card scroll tax-table" data-reveal="right">
            <table className="stack">
              <caption className="sr-only">Impuestos por valor de la compra, de Estados Unidos a Colombia</caption>
              <thead>
                <tr>
                  <th scope="col">Tu compra en EE. UU.</th>
                  <th scope="col">Arancel</th>
                  <th scope="col">IVA</th>
                  <th scope="col">Pagas</th>
                </tr>
              </thead>
              <tbody>
                {rows(trm).map((r, n) => (
                  <tr key={r.when + r.note} style={{ '--r': n } as CSSProperties}>
                    <td data-l="Compra">
                      <strong>{r.when}</strong>
                      <small className="row-note">{r.note}</small>
                    </td>
                    <td data-l="Arancel">
                      <span className={`tag ${r.dt}`}>{r.duty}</span>
                    </td>
                    <td data-l="IVA">
                      <span className={`tag ${r.it}`}>{r.iva}</span>
                    </td>
                    <td data-l="Pagas">
                      <span className={`tag big ${r.tt}`}>{r.total}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="tax-notes">
            <li data-reveal style={{ '--i': 1 } as CSSProperties}>
              <Icon name="calculator" size={20} />
              <span>El arancel se cobra sobre producto + flete + seguro; el IVA, sobre ese valor más el arancel.</span>
            </li>
            <li data-reveal style={{ '--i': 2 } as CSSProperties}>
              <Icon name="truck" size={20} />
              <span>
                Por courier se pueden traer hasta USD {R.courierMaxFOB.toLocaleString('es-CO')} y {R.courierMaxKg} kg por envío, y un solo celular.
              </span>
            </li>
            <li data-reveal style={{ '--i': 3 } as CSSProperties}>
              <Icon name="shield" size={20} />
              <span>El límite de USD 50 del Decreto 1474 de 2025 ya no aplica: la Corte lo declaró inexequible.</span>
            </li>
          </ul>

          <p className="sources">
            Fuentes:{' '}
            {SOURCES.map((s, i) => (
              <span key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer">
                  {s.label}
                </a>
                {i < SOURCES.length - 1 ? ' · ' : ''}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
