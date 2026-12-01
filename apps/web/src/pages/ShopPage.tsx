import { categoryLabel, STORE_CATEGORIES } from '@bryball/core';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon } from '../components/Icon';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { api } from '../lib/api';
import { EmptyCatalog, GridSkeleton, ProductGrid } from './HomePage';

const SORTS = [
  { v: 'new', l: 'Más nuevos' },
  { v: 'price-asc', l: 'Menor precio' },
  { v: 'price-desc', l: 'Mayor precio' },
];

/** Catálogo con filtros sincronizados en la URL (se pueden compartir y volver atrás). */
export function ShopPage() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const f = {
    categoria: params.get('categoria') ?? '',
    marca: params.get('marca') ?? '',
    talla: params.get('talla') ?? '',
    min: params.get('min') ?? '',
    max: params.get('max') ?? '',
    orden: params.get('orden') ?? 'new',
    q: params.get('q') ?? '',
  };
  const cats = f.categoria ? f.categoria.split(',').filter(Boolean) : [];
  const title = f.q ? `Resultados para “${f.q}”` : cats.length ? cats.map(categoryLabel).join(', ') : 'Tienda';
  usePageMeta(`${title} · BryBall Importaciones`);

  const res = useAsync(
    () => api.products({ category: f.categoria, brand: f.marca, size: f.talla, min: f.min, max: f.max, sort: f.orden, q: f.q }),
    [params.toString()],
  );
  const facets = res.status === 'ok' ? res.data.facets : null;

  const setF = (k: keyof typeof f, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: k === 'min' || k === 'max' });
  };
  const toggleCat = (id: string) => {
    const next = cats.includes(id) ? cats.filter((c) => c !== id) : [...cats, id];
    setF('categoria', STORE_CATEGORIES.map((c) => c.id).filter((c) => next.includes(c)).join(','));
  };
  const clear = () => setParams(new URLSearchParams(f.q ? { q: f.q } : {}));
  const active = (['marca', 'talla', 'min', 'max'] as const).filter((k) => f[k]);

  useEffect(() => {
    document.body.style.overflow = filtersOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [filtersOpen]);

  const onPrice = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const next = new URLSearchParams(params);
    ['min', 'max'].forEach((k) => {
      const v = String(fd.get(k) ?? '').trim();
      if (v && Number(v) >= 0) next.set(k, v);
      else next.delete(k);
    });
    setParams(next);
  };

  return (
    <div className="shop wrap">
      <div className="shop-head">
        <div>
          <nav className="crumbs" aria-label="Ruta">
            <Link to="/">Inicio</Link> / <span>{title}</span>
          </nav>
          <h1>{title}</h1>
          <p className="muted">{res.status === 'ok' ? `${res.data.items.length} ${res.data.items.length === 1 ? 'producto' : 'productos'}` : 'Cargando…'}</p>
        </div>
        <div className="shop-tools">
          <button type="button" className="btn btn-outline-dark filters-toggle" onClick={() => setFiltersOpen(true)} aria-expanded={filtersOpen} aria-controls="filters">
            <Icon name="filter" size={18} /> Filtros {active.length + cats.length > 0 && <span className="badge">{active.length + cats.length}</span>}
          </button>
          <label className="sort">
            <span className="sr-only">Ordenar por</span>
            <select value={f.orden} onChange={(e) => setF('orden', e.target.value === 'new' ? '' : e.target.value)}>
              {SORTS.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.l}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {(active.length + cats.length > 0 || f.q) && (
        <div className="chips" aria-label="Filtros activos">
          {f.q && (
            <button type="button" className="chip-x" onClick={() => setF('q', '')}>
              “{f.q}” <Icon name="close" size={14} />
            </button>
          )}
          {cats.map((c) => (
            <button key={c} type="button" className="chip-x" onClick={() => toggleCat(c)}>
              {categoryLabel(c)}
              <Icon name="close" size={14} />
            </button>
          ))}
          {active.map((k) => (
            <button key={k} type="button" className="chip-x" onClick={() => setF(k, '')}>
              {k === 'min' ? `Desde USD ${f[k]}` : k === 'max' ? `Hasta USD ${f[k]}` : k === 'talla' ? `Talla ${f[k]}` : f[k]}
              <Icon name="close" size={14} />
            </button>
          ))}
          {active.length + cats.length > 1 && (
            <button type="button" className="link-btn" onClick={clear}>
              Limpiar todo
            </button>
          )}
        </div>
      )}

      <div className="shop-body">
        <aside id="filters" className={`filters ${filtersOpen ? 'is-open' : ''}`} aria-label="Filtros">
          <div className="filters-head">
            <h2>Filtros</h2>
            <button type="button" className="icon-btn" onClick={() => setFiltersOpen(false)} aria-label="Cerrar filtros">
              <Icon name="close" />
            </button>
          </div>

          <fieldset>
            <legend>Categoría</legend>
            <button type="button" className={`fopt fcheck ${!cats.length ? 'on' : ''}`} aria-pressed={!cats.length} onClick={() => setF('categoria', '')}>
              Todas
            </button>
            {STORE_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`fopt fcheck ${cats.includes(c.id) ? 'on' : ''}`}
                aria-pressed={cats.includes(c.id)}
                onClick={() => toggleCat(c.id)}
              >
                {c.label}
              </button>
            ))}
          </fieldset>

          {facets && facets.brands.length > 0 && (
            <fieldset>
              <legend>Marca</legend>
              <button type="button" className={`fopt ${!f.marca ? 'on' : ''}`} onClick={() => setF('marca', '')}>
                Todas
              </button>
              {facets.brands.map((b) => (
                <button key={b} type="button" className={`fopt ${f.marca.toLowerCase() === b.toLowerCase() ? 'on' : ''}`} onClick={() => setF('marca', b)}>
                  {b}
                </button>
              ))}
            </fieldset>
          )}

          {facets && facets.sizes.length > 0 && (
            <fieldset>
              <legend>Talla</legend>
              <div className="size-chips">
                {facets.sizes.map((s) => (
                  <button key={s} type="button" aria-pressed={f.talla === s} className={f.talla === s ? 'on' : ''} onClick={() => setF('talla', f.talla === s ? '' : s)}>
                    {s}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset>
            <legend>Precio (USD)</legend>
            <form className="price-form" onSubmit={onPrice} key={`${f.min}-${f.max}`}>
              <label>
                <span className="sr-only">Mínimo</span>
                <input name="min" type="number" inputMode="decimal" min={0} placeholder="Mín." defaultValue={f.min} />
              </label>
              <span aria-hidden="true">—</span>
              <label>
                <span className="sr-only">Máximo</span>
                <input name="max" type="number" inputMode="decimal" min={0} placeholder="Máx." defaultValue={f.max} />
              </label>
              <button type="submit" className="btn btn-dark">
                Aplicar
              </button>
            </form>
          </fieldset>

          <button type="button" className="btn btn-red filters-done" onClick={() => setFiltersOpen(false)}>
            Ver {res.status === 'ok' ? res.data.items.length : ''} productos
          </button>
        </aside>
        {filtersOpen && <button type="button" className="filters-scrim" aria-label="Cerrar filtros" onClick={() => setFiltersOpen(false)} />}

        <div className="shop-results">
          {res.status === 'loading' && <GridSkeleton n={8} />}
          {res.status === 'error' && <EmptyCatalog error />}
          {res.status === 'ok' && (res.data.items.length ? <ProductGrid items={res.data.items} /> : <EmptyCatalog filtered={active.length + cats.length > 0 || !!f.q} />)}
        </div>
      </div>
    </div>
  );
}
