import type { CSSProperties } from 'react';
import { BENEFITS, waLink } from '../content/site';
import { SplitTitle } from './fx';
import { Icon } from './Icon';
import './WhyBryBall.css';

/** Por qué elegir BryBall: un beneficio principal grande y tres de apoyo, sobre fondo negro. */
export function WhyBryBall() {
  const [main, ...rest] = BENEFITS;
  const wa = waLink('Hola BryBall, tengo una pregunta antes de cotizar.');
  return (
    <section className="band dark why" id="por-que" aria-labelledby="why-title">
      <div className="wrap why-grid">
        <div className="why-intro">
          <span className="kicker" data-reveal>
            ¿Por qué BryBall?
          </span>
          <SplitTitle id="why-title" text="Importar sin adivinar cuánto vas a pagar." accent={['adivinar']} />
          <p data-reveal>
            Te mostramos el costo completo antes de comprar y te acompañamos en cada paso, para que solo te preocupes por estrenar.
          </p>
          {wa && (
            <a className="btn btn-outline" href={wa} target="_blank" rel="noopener noreferrer" data-reveal>
              <Icon name="whatsapp" size={20} /> Hablar con BryBall
            </a>
          )}
        </div>

        <div className="why-cards">
          {main && (
            <article className="why-main" data-reveal="right">
              <span className="why-icon">
                <Icon name={main.icon} size={30} />
              </span>
              <h3>{main.title}</h3>
              <p>{main.text}</p>
              <ul className="why-receipt" aria-label="Lo que incluye la cotización">
                {['Producto', 'Tarifa BryBall', 'Envío a Colombia', 'Impuestos DIAN'].map((x) => (
                  <li key={x}>
                    <Icon name="check" size={16} /> {x}
                  </li>
                ))}
              </ul>
            </article>
          )}
          {rest.map((b, i) => (
            <article key={b.title} className="why-item" data-reveal style={{ '--i': i + 1 } as CSSProperties}>
              <span className="why-icon">
                <Icon name={b.icon} size={24} />
              </span>
              <div>
                <h3>{b.title}</h3>
                <p>{b.text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
