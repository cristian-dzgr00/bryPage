import { STORES } from '../content/site';
import { SplitTitle } from './fx';
import './Stores.css';

/** Cinta continua con las tiendas de EE. UU. donde compramos. Clic → abre el cotizador con la tienda. */
export function Stores({ onPick }: { onPick: (store: string) => void }) {
  const row = (hidden: boolean) =>
    STORES.map((s) => (
      <li key={s}>
        <button type="button" tabIndex={hidden ? -1 : 0} onClick={() => onPick(s)} aria-label={`Cotizar un producto de ${s}`}>
          {s}
        </button>
      </li>
    ));

  return (
    <section className="stores" id="tiendas" aria-labelledby="stores-title">
      <div className="wrap stores-head">
        <SplitTitle id="stores-title" text="Las marcas que quieres, en un solo lugar." accent={['marcas']} />
        <p data-reveal>Compramos en tiendas de Estados Unidos como estas y en cualquier otra que nos indiques. Toca una para cotizar.</p>
      </div>
      <div className="mq" data-reveal>
        <div className="mq-track">
          <ul>{row(false)}</ul>
          <ul aria-hidden="true">{row(true)}</ul>
        </div>
      </div>
    </section>
  );
}
