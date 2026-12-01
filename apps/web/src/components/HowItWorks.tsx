import type { CSSProperties } from 'react';
import { STEPS } from '../content/site';
import { SplitTitle } from './fx';
import { Icon } from './Icon';
import './HowItWorks.css';

/** Proceso en 4 pasos: línea de tiempo horizontal en escritorio y vertical en móvil. */
export function HowItWorks() {
  return (
    <section className="band how" id="como-funciona" aria-labelledby="how-title">
      <div className="wrap">
        <div className="section-head center">
          <span className="kicker" data-reveal>
            Cómo funciona
          </span>
          <SplitTitle id="how-title" text="Así de fácil es comprar afuera" />
          <p data-reveal>Cuatro pasos, y tú solo te encargas del primero.</p>
        </div>

        <ol className="timeline" data-reveal="line">
          {STEPS.map((s, i) => (
            <li key={s.title} className="tl-step" data-reveal style={{ '--i': i + 1 } as CSSProperties}>
              <div className="tl-marker">
                <span className="tl-icon">
                  <Icon name={s.icon} size={26} />
                </span>
              </div>
              <span className="tl-num" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3>
                <span className="sr-only">Paso {i + 1}: </span>
                {s.title}
              </h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="how-cta" data-reveal>
          <a className="btn btn-red" href="#cotizar">
            Empezar con el paso 1 <Icon name="arrow" className="arrow" />
          </a>
        </div>
      </div>
    </section>
  );
}
