import { categoryLabel } from '@bryball/core';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Icon } from '../components/Icon';
import { Lightbox } from '../components/store/Lightbox';
import { ProductImage } from '../components/store/ProductImage';
import { waLink } from '../content/site';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { api } from '../lib/api';
import { cop, usd } from '../lib/format';
import { useCart } from '../state/cart';
import { useSite } from '../state/site';
import { ProductGrid } from './HomePage';
import { NotFoundPage } from './NotFoundPage';

export function ProductPage() {
  const { slug = '' } = useParams();
  const res = useAsync(() => api.product(slug), [slug]);
  const { add } = useCart();
  const { trm } = useSite();
  const [img, setImg] = useState(0);
  const touchX = useRef<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const [size, setSize] = useState('');
  const [error, setError] = useState('');

  const p = res.status === 'ok' ? res.data : null;
  usePageMeta(p ? `${p.brand} ${p.name} · BryBall` : 'Producto · BryBall', p?.description.slice(0, 150));
  const related = useAsync(() => (p ? api.products({ category: p.category, limit: 5 }) : Promise.resolve(null)), [p?.id]);

  useEffect(() => {
    setImg(0);
    setZoom(false);
    setSize('');
    setError('');
  }, [slug]);

  // Si solo hay una talla disponible, se selecciona sola
  useEffect(() => {
    if (p) {
      const avail = p.sizes.filter((s) => s.stock > 0);
      if (avail.length === 1) setSize(avail[0]!.label);
    }
  }, [p]);

  if (res.status === 'loading')
    return (
      <div className="wrap pdp skeleton">
        <div className="pimg" />
        <div />
      </div>
    );
  if (res.status === 'error' || !p) return <NotFoundPage what="producto" />;

  const off = p.compareAtUSD && p.compareAtUSD > p.priceUSD ? Math.round((1 - p.priceUSD / p.compareAtUSD) * 100) : 0;
  const stockOf = (s: string) => p.sizes.find((x) => x.label === s)?.stock ?? 0;
  const onAdd = () => {
    if (!size) {
      setError('Elige una talla.');
      return;
    }
    add(p, size, 1);
  };
  const wa = waLink(`Hola BryBall, tengo una pregunta sobre ${p.brand} ${p.name}${size ? ` (talla ${size})` : ''}.`);
  const others = related.status === 'ok' && related.data ? related.data.items.filter((x) => x.id !== p.id).slice(0, 4) : [];

  const total = p.images.length;
  // Pasa de foto en círculo: después de la última vuelve a la primera
  const go = (dir: 1 | -1) => setImg((i) => (i + dir + total) % total);

  return (
    <>
      <div className="wrap pdp">
        <nav className="crumbs pdp-crumbs" aria-label="Ruta">
          <Link to="/">Inicio</Link> / <Link to={`/tienda?categoria=${p.category}`}>{categoryLabel(p.category)}</Link> / <span>{p.name}</span>
        </nav>

        <div className="pdp-gallery">
          <div
            className="pdp-stage"
            onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
            onTouchEnd={(e) => {
              const start = touchX.current;
              const end = e.changedTouches[0]?.clientX;
              touchX.current = null;
              if (start == null || end == null || Math.abs(end - start) < 40 || total < 2) return;
              go(end < start ? 1 : -1);
            }}
          >
            <ProductImage src={p.images[img]} alt={`${p.brand} ${p.name}`} eager className="pdp-main" />
            {p.images[img] && (
              <button type="button" className="pdp-zoom" aria-label="Ver foto en grande" onClick={() => setZoom(true)}>
                <span className="pdp-zoom-hint">
                  <Icon name="search" size={16} /> Clic para ampliar
                </span>
              </button>
            )}
            {total > 1 && (
              <>
                <button type="button" className="pdp-nav prev" aria-label="Foto anterior" onClick={() => go(-1)}>
                  <Icon name="prev" size={22} />
                </button>
                <button type="button" className="pdp-nav next" aria-label="Foto siguiente" onClick={() => go(1)}>
                  <Icon name="next" size={22} />
                </button>
                <span className="pdp-count num" aria-live="polite">
                  {img + 1} / {total}
                </span>
              </>
            )}
          </div>
          {p.images.length > 1 && (
            <div className="pdp-thumbs" role="tablist" aria-label="Fotos del producto">
              {p.images.map((src, i) => (
                <button key={src} type="button" role="tab" aria-selected={img === i} aria-label={`Foto ${i + 1}`} className={img === i ? 'on' : ''} onClick={() => setImg(i)}>
                  <img src={src} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pdp-info">
          <Link to={`/tienda?marca=${encodeURIComponent(p.brand)}`} className="pdp-brand">
            {p.brand}
          </Link>
          <h1>{p.name}</h1>
          <div className="pdp-price">
            <strong className="num">{usd(p.priceUSD)}</strong>
            {off > 0 && (
              <>
                <s className="num">{usd(p.compareAtUSD!)}</s>
                <span className="tag-off">−{off}%</span>
              </>
            )}
          </div>
          <p className="pdp-cop">Aprox. {cop(p.priceUSD * trm)} al pagar en pesos</p>
          {p.isNew && <span className="tag-new inline">Nuevo</span>}

          <div className="pdp-sizes">
            <div className="pdp-sizes-head">
              <span id="size-label">Talla{size ? `: ${size}` : ''}</span>
              {size && stockOf(size) > 0 && stockOf(size) <= 2 && <span className="low">Últimas {stockOf(size)} unidades</span>}
            </div>
            <div className="size-chips big" role="radiogroup" aria-labelledby="size-label">
              {p.sizes.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  role="radio"
                  aria-checked={size === s.label}
                  disabled={s.stock <= 0}
                  className={size === s.label ? 'on' : ''}
                  onClick={() => {
                    setSize(s.label);
                    setError('');
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
          </div>

          {p.inStock ? (
            <button type="button" className="btn btn-red pdp-add" onClick={onAdd}>
              <Icon name="bag" size={20} /> Agregar a la bolsa
            </button>
          ) : (
            <div className="notice warn">
              <Icon name="alert" size={20} />
              <div>
                <strong>Agotado</strong>
                <p>Podemos traerlo de Estados Unidos a pedido.</p>
              </div>
            </div>
          )}
          {wa && (
            <a className="btn btn-outline-dark pdp-ask" href={wa} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={20} /> Preguntar por WhatsApp
            </a>
          )}

          <ul className="pdp-perks">
            <li>
              <Icon name="lock" size={18} /> Pago seguro con Bold
            </li>
            <li>
              <Icon name="chat" size={18} /> Te escribimos para coordinar la entrega
            </li>
          </ul>

          {(p.description || p.colors.length > 0) && (
            <details className="pdp-details" open>
              <summary>Detalles</summary>
              {p.colors.length > 0 && <p>Color: {p.colors.join(', ')}</p>}
              {p.description && <p className="pdp-desc">{p.description}</p>}
            </details>
          )}
        </div>
      </div>

      {others.length > 0 && (
        <section className="band alt" aria-labelledby="rel-title">
          <div className="wrap">
            <h2 id="rel-title" className="rel-title">
              También te puede gustar
            </h2>
            <ProductGrid items={others} />
          </div>
        </section>
      )}
      {zoom && p.images.length > 0 && <Lightbox images={p.images} index={img} alt={`${p.brand} ${p.name}`} onIndex={setImg} onClose={() => setZoom(false)} />}
    </>
  );
}
