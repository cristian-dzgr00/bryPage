import { categoryLabel, STORE_CATEGORIES, type PublicProduct } from '@bryball/core';
import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { SplitTitle } from '../components/fx';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { ProductCard } from '../components/store/ProductCard';
import { STORES, waLink } from '../content/site';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { api } from '../lib/api';

const quoteWa = waLink('Hola BryBall, quiero cotizar un producto de Estados Unidos.');

const PERKS = [
  { icon: 'lock' as const, title: 'Pago seguro con Bold', text: 'Pagas en la pasarela de Bold; nosotros nunca vemos los datos de tu tarjeta.' },
  { icon: 'chat' as const, title: 'Atención por WhatsApp', text: 'Resolvemos tus dudas de tallas, envío y pedidos con una persona.' },
  { icon: 'globe' as const, title: 'Importamos a pedido', text: 'Si no está en la tienda, lo cotizamos y lo traemos de Estados Unidos.' },
  { icon: 'receipt' as const, title: 'Precios claros en dólares', text: 'Ves el precio en USD y al pagar el equivalente en pesos con la TRM vigente.' },
];

export function HomePage() {
  usePageMeta('BryBall Importaciones · Tienda multimarca', 'Sneakers, ropa y accesorios de las marcas que quieres, con pago seguro y envío en Colombia.');
  const all = useAsync(() => api.products({ limit: 60 }), []);
  const [tab, setTab] = useState('todo');

  const products = all.status === 'ok' ? all.data.items : [];
  const brands = all.status === 'ok' && all.data.facets.brands.length ? all.data.facets.brands : null;
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    products.forEach((p) => m.set(p.category, (m.get(p.category) ?? 0) + 1));
    return m;
  }, [products]);
  const heroPics = products.filter((p) => p.images[0]).slice(0, 2);
  const tabs = ['todo', ...STORE_CATEGORIES.map((c) => c.id).filter((id) => counts.has(id))];
  const shown = products.filter((p) => tab === 'todo' || p.category === tab).slice(0, 8);

  return (
    <>
      {/* ── Hero ── */}
      <section className="shero" aria-labelledby="home-title">
        <div className="shero-in wrap">
          <div className="shero-copy">
            <span className="kicker">BryBall Importaciones</span>
            <SplitTitle as="h1" id="home-title" text="Todas las marcas. Un solo estilo: el tuyo." accent={['tuyo.']} />
            <p className="shero-lead">Sneakers, ropa y accesorios de las marcas que buscas. Y si no lo tenemos, lo importamos de Estados Unidos para ti.</p>
            <div className="shero-ctas">
              <Link className="btn btn-red" to="/tienda">
                Comprar ahora <Icon name="arrow" className="arrow" />
              </Link>
            </div>
          </div>
          <div className={`shero-visual ${heroPics.length ? 'has-pics' : ''}`}>
            {heroPics.length ? (
              heroPics.map((p, i) => (
                <Link key={p.id} to={`/producto/${p.slug}`} className={`shero-pic pic-${i}`}>
                  <img src={p.images[0]} alt={`${p.brand} ${p.name}`} loading="eager" />
                  <span className="shero-pic-tag">
                    <small>{p.brand}</small>
                    {p.name}
                  </span>
                </Link>
              ))
            ) : (
              <div className="shero-logo">
                <span className="shero-ring" aria-hidden="true" />
                <Logo height={260} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── Marcas ── */}
      <section className="brandbar" aria-label={brands ? 'Marcas de la tienda' : 'Tiendas donde compramos'}>
        <div className="brandbar-track">
          {[0, 1].map((k) => (
            <ul key={k} aria-hidden={k === 1 || undefined}>
              {(brands ?? STORES).map((b) => (
                <li key={b}>
                  <Link to={brands ? `/tienda?marca=${encodeURIComponent(b)}` : '/tienda'} tabIndex={k === 1 ? -1 : 0}>
                    {b}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </section>

      {/* ── Categorías ── */}
      <section className="band" aria-labelledby="cats-title">
        <div className="wrap">
          <div className="row-head">
            <SplitTitle id="cats-title" text="Compra por categoría" />
            <Link to="/tienda" className="row-link">
              Ver todo <Icon name="arrow" size={18} />
            </Link>
          </div>
          <div className="scats">
            {STORE_CATEGORIES.map((c, i) => (
              <Link key={c.id} to={`/tienda?categoria=${c.id}`} className={`scat scat-${i}`} data-reveal style={{ '--i': i } as CSSProperties}>
                <span className="scat-name">{c.label}</span>
                <span className="scat-count">{counts.get(c.id) ? `${counts.get(c.id)} ${counts.get(c.id) === 1 ? 'producto' : 'productos'}` : 'Ver categoría'} →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Nuevos ingresos ── */}
      <section className="band alt" aria-labelledby="new-title">
        <div className="wrap">
          <div className="row-head">
            <SplitTitle id="new-title" text="Nuevos ingresos" />
            {tabs.length > 1 && (
              <div className="tabs" role="tablist" aria-label="Filtrar por categoría">
                {tabs.map((t) => (
                  <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
                    {t === 'todo' ? 'Todo' : categoryLabel(t)}
                  </button>
                ))}
              </div>
            )}
          </div>
          {all.status === 'loading' && <GridSkeleton />}
          {all.status === 'error' && <EmptyCatalog error />}
          {all.status === 'ok' && (shown.length ? <ProductGrid items={shown} /> : <EmptyCatalog />)}
          {shown.length > 0 && (
            <div className="center-cta">
              <Link to="/tienda" className="btn btn-dark">
                Ver toda la tienda <Icon name="arrow" className="arrow" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ── Importar a pedido ── */}
      <section className="import-banner" aria-labelledby="imp-title">
        <div className="wrap import-in">
          <div>
            <span className="kicker">Importaciones a pedido</span>
            <h2 id="imp-title">¿No lo encuentras? Lo traemos de Estados Unidos.</h2>
            <p>Mándanos el enlace de cualquier tienda de EE. UU. y te damos el precio final con envío e impuestos antes de pagar.</p>
          </div>
          <ol className="import-steps">
            {['Envías el enlace', 'Te cotizamos todo', 'Lo compramos y lo enviamos'].map((s, i) => (
              <li key={s} data-reveal style={{ '--i': i } as CSSProperties}>
                <span className="num">{String(i + 1).padStart(2, '0')}</span>
                {s}
              </li>
            ))}
          </ol>
          {quoteWa && (
            <a className="btn btn-white" href={quoteWa} target="_blank" rel="noopener noreferrer">
              Cotizar por WhatsApp <Icon name="arrow" className="arrow" />
            </a>
          )}
        </div>
      </section>

      {/* ── Beneficios ── */}
      <section className="band perks-band" aria-label="Por qué comprar en BryBall">
        <div className="wrap perks">
          {PERKS.map((p, i) => (
            <div key={p.title} className="perk" data-reveal style={{ '--i': i } as CSSProperties}>
              <span className="perk-icon">
                <Icon name={p.icon} size={24} />
              </span>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function ProductGrid({ items }: { items: PublicProduct[] }) {
  return (
    <div className="pgrid">
      {items.map((p, i) => (
        <ProductCard key={p.id} p={p} i={i} />
      ))}
    </div>
  );
}

export function GridSkeleton({ n = 4 }: { n?: number }) {
  return (
    <div className="pgrid" aria-busy="true" aria-label="Cargando productos">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="pcard skeleton">
          <div className="pimg" />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}

export function EmptyCatalog({ error = false, filtered = false }: { error?: boolean; filtered?: boolean }) {
  return (
    <div className="empty">
      <Icon name={error ? 'alert' : 'bag'} size={40} />
      <h3>{error ? 'No pudimos cargar los productos' : filtered ? 'No hay productos con esos filtros' : 'Pronto verás productos aquí'}</h3>
      <p>
        {error
          ? 'Revisa tu conexión e intenta de nuevo.'
          : filtered
            ? 'Prueba quitando algún filtro.'
            : 'Estamos subiendo el catálogo. Mientras tanto, podemos traerte lo que quieras de Estados Unidos.'}
      </p>
      {!filtered && quoteWa && (
        <a className="btn btn-red" href={quoteWa} target="_blank" rel="noopener noreferrer">
          Cotizar por WhatsApp
        </a>
      )}
    </div>
  );
}
