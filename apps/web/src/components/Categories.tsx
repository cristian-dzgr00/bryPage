import type { CSSProperties } from 'react';
import { CATEGORY_TILES, type CategoryTile } from '../content/site';
import { SplitTitle } from './fx';
import { Icon } from './Icon';
import { Logo } from './Logo';
import './Categories.css';

/** Tipos de producto que BryBall cotiza. No es un catálogo con stock: cada tarjeta abre el cotizador. */
export function Categories({ onPick }: { onPick: (tile: CategoryTile) => void }) {
  const [feature, ...rest] = CATEGORY_TILES;
  return (
    <section className="band alt" id="categorias" aria-labelledby="cat-title">
      <div className="wrap">
        <div className="section-head">
          <span className="kicker" data-reveal>
            Categorías
          </span>
          <SplitTitle id="cat-title" text="¿Qué quieres traer de Estados Unidos?" />
          <p data-reveal>Elige el tipo de producto y te llevamos al cotizador con todo listo.</p>
        </div>

        <div className="cats">
          {feature && (
            <a href="#cotizar" className="cat cat-feature" onClick={() => onPick(feature)} data-reveal="left">
              <span className="cat-feature-art" aria-hidden="true">
                <Logo variant="shoe" height={260} eager={false} />
              </span>
              <span className="cat-body">
                <span className="cat-tag">La especialidad de la casa</span>
                <h3>{feature.title}</h3>
                <span className="cat-text">{feature.text}</span>
                <span className="cat-go">
                  Cotizar sneakers <Icon name="arrow" size={18} />
                </span>
              </span>
            </a>
          )}
          {rest.map((t, i) => (
            <a href="#cotizar" key={t.id} className="cat" onClick={() => onPick(t)} data-reveal style={{ '--i': (i % 4) + 1 } as CSSProperties}>
              <span className="cat-icon">
                <Icon name={t.icon} size={26} />
              </span>
              <h3>{t.title}</h3>
              <span className="cat-text">{t.text}</span>
              <span className="cat-go" aria-hidden="true">
                Cotizar <Icon name="arrow" size={16} />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
