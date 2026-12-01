import { categoryLabel, type PublicProduct } from '@bryball/core';
import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { usd } from '../../lib/format';
import { ProductImage } from './ProductImage';

export function ProductCard({ p, i = 0 }: { p: PublicProduct; i?: number }) {
  const off = p.compareAtUSD && p.compareAtUSD > p.priceUSD ? Math.round((1 - p.priceUSD / p.compareAtUSD) * 100) : 0;
  return (
    <article className="pcard" data-reveal style={{ '--i': i % 4 } as CSSProperties}>
      <Link to={`/producto/${p.slug}`} className="pcard-link" aria-label={`${p.brand} ${p.name}, ${usd(p.priceUSD)}`}>
        <div className="pcard-media">
          <ProductImage src={p.images[0]} alt={`${p.brand} ${p.name}`} />
          {p.images[1] && <img className="pcard-alt" src={p.images[1]} alt="" loading="lazy" aria-hidden="true" />}
          <div className="pcard-tags">
            {p.isNew && <span className="tag-new">Nuevo</span>}
            {off > 0 && <span className="tag-off">−{off}%</span>}
            {!p.inStock && <span className="tag-out">Agotado</span>}
          </div>
        </div>
        <div className="pcard-body">
          <span className="pcard-brand">{p.brand}</span>
          <h3>{p.name}</h3>
          <span className="pcard-meta">{p.subcategory ? `${categoryLabel(p.category)} · ${p.subcategory}` : categoryLabel(p.category)}</span>
          <div className="pcard-price">
            <strong className="num">{usd(p.priceUSD)}</strong>
            {off > 0 && <s className="num">{usd(p.compareAtUSD!)}</s>}
          </div>
        </div>
      </Link>
    </article>
  );
}
