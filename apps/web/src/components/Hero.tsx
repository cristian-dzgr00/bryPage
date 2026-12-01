import { SERVICE_CONFIG, TAX_RULES } from '@bryball/core';
import { SplitTitle } from './fx';
import { Icon } from './Icon';
import { Logo } from './Logo';
import './Hero.css';

const standard = SERVICE_CONFIG.tiers[1]!.base;

export function Hero() {
  return (
    <section className="hero" id="top" aria-labelledby="hero-title">
      <div className="hero-bg" aria-hidden="true">
        <span className="hero-glow" />
        <span className="hero-grid" />
      </div>

      <div className="hero-in wrap">
        <div className="hero-copy">
          <span className="kicker">Importaciones desde Estados Unidos</span>
          <SplitTitle as="h1" id="hero-title" text="Lo que quieres, lo traemos." accent={['traemos']} />
          <p className="hero-lead">
            Encuentra tus sneakers, ropa o tecnología en cualquier tienda de EE. UU. Nosotros los compramos y te los enviamos a
            Colombia con el precio final calculado antes de pagar.
          </p>
          <div className="hero-ctas">
            <a className="btn btn-red" href="#cotizar">
              Cotizar importación <Icon name="arrow" className="arrow" />
            </a>
            <a className="btn btn-outline" href="#categorias">
              Explorar categorías
            </a>
          </div>
          <ul className="hero-trust">
            <li>
              <Icon name="receipt" size={22} />
              <span>
                <strong className="num">USD {standard}</strong> pedido estándar
              </span>
            </li>
            <li>
              <Icon name="shield" size={22} />
              <span>
                <strong>0% impuestos</strong> hasta USD {TAX_RULES.ivaFreeLimitFOB}
              </span>
            </li>
            <li>
              <Icon name="chat" size={22} />
              <span>
                <strong>Atención</strong> por WhatsApp
              </span>
            </li>
          </ul>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <svg className="hero-route" viewBox="0 0 560 460">
            <circle cx="280" cy="236" r="200" fill="none" stroke="#fff" strokeOpacity="0.1" strokeDasharray="3 9" />
            <circle cx="280" cy="236" r="150" fill="none" stroke="#c8102e" strokeOpacity="0.35" />
            <path id="route" d="M30 120 Q 280 -40 540 110" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" />
            <g className="plane">
              <animateMotion dur="8s" repeatCount="indefinite" rotate="auto" path="M30 120 Q 280 -40 540 110" />
              <path d="M-14 -2.5 L12 -2.5 L19 0 L12 2.5 L-14 2.5 Z M-2 -2.5 L-9 -14 L-4 -14 L7 -2.5 Z M-2 2.5 L-9 14 L-4 14 L7 2.5 Z" fill="#fff" />
            </g>
          </svg>
          <div className="hero-logo">
            <Logo height={300} />
          </div>
          <div className="hero-chip chip-a">
            <span className="dot" /> MIA → COL
          </div>
          <div className="hero-chip chip-b">
            <Icon name="check" size={16} /> Precio final antes de pagar
          </div>
        </div>
      </div>
    </section>
  );
}
