import type { CSSProperties } from 'react';
import { FAQ, waLink } from '../content/site';
import { SplitTitle } from './fx';
import { Icon } from './Icon';
import './Faq.css';

export function Faq() {
  const wa = waLink('Hola BryBall, tengo una pregunta.');
  return (
    <section className="band alt" id="preguntas" aria-labelledby="faq-title">
      <div className="wrap faq-wrap">
        <div className="section-head">
          <span className="kicker" data-reveal>
            Preguntas frecuentes
          </span>
          <SplitTitle id="faq-title" text="Resolvemos tus dudas" />
          <p data-reveal>Lo que más nos preguntan antes del primer pedido.</p>
          {wa && (
            <a className="btn btn-dark faq-wa" href={wa} target="_blank" rel="noopener noreferrer" data-reveal>
              <Icon name="whatsapp" size={20} /> Pregúntanos por WhatsApp
            </a>
          )}
        </div>
        <div className="faq">
          {FAQ.map((f, i) => (
            <details key={f.q} open={i === 0} data-reveal style={{ '--i': i } as CSSProperties}>
              <summary>
                {f.q}
                <span className="faq-icon" aria-hidden="true" />
              </summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
