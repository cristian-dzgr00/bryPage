import { STORE_CATEGORIES, type StoreCategory, type Subcategory } from '@bryball/core';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Icon } from '../../components/Icon';
import { api, ApiError, type ProductForm } from '../../lib/api';

const PRESETS: { label: string; sizes: string[] }[] = [
  { label: 'Tenis (US 6–12)', sizes: ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '12'] },
  { label: 'Ropa (XS–XL)', sizes: ['XS', 'S', 'M', 'L', 'XL'] },
  { label: 'Talla única', sizes: ['Única'] },
];

const EMPTY: ProductForm = {
  name: '',
  brand: '',
  category: 'sneakers',
  subcategoryId: null,
  description: '',
  priceUSD: 0,
  compareAtUSD: null,
  images: [],
  sizes: [{ label: 'Única', stock: 1 }],
  colors: [],
  isNew: true,
  featured: false,
  active: true,
};

export function ProductEditor() {
  const { id } = useParams();
  const editing = id ? Number(id) : undefined;
  const nav = useNavigate();
  const [f, setF] = useState<ProductForm>(EMPTY);
  const [colors, setColors] = useState('');
  const [loading, setLoading] = useState(!!editing);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [brands, setBrands] = useState<string[]>([]);
  const [subs, setSubs] = useState<Subcategory[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.admin
      .categories()
      .then(setSubs)
      .catch(() => undefined);
    api.admin
      .products()
      .then((all) => setBrands([...new Set(all.map((p) => p.brand))].sort()))
      .catch(() => undefined);
    if (!editing) return;
    api.admin
      .product(editing)
      .then((p) => {
        const { id: _i, slug: _s, subcategory: _sub, createdAt: _c, updatedAt: _u, ...rest } = p;
        setF(rest);
        setColors(p.colors.join(', '));
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [editing]);

  const set = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => setF((p) => ({ ...p, [k]: v }));

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 8 - f.images.length);
    e.target.value = '';
    if (!files.length) return;
    const big = files.find((x) => x.size > 5 * 1024 * 1024);
    if (big) {
      setError(`"${big.name}" pesa más de 5 MB.`);
      return;
    }
    setUploading(true);
    setError('');
    try {
      const { paths } = await api.admin.upload(files);
      setF((p) => ({ ...p, images: [...p.images, ...paths].slice(0, 8) }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron subir las fotos.');
    } finally {
      setUploading(false);
    }
  };

  const moveImg = (i: number, dir: -1 | 1) =>
    setF((p) => {
      const imgs = [...p.images];
      const j = i + dir;
      if (j < 0 || j >= imgs.length) return p;
      [imgs[i], imgs[j]] = [imgs[j]!, imgs[i]!];
      return { ...p, images: imgs };
    });

  const setSize = (i: number, patch: Partial<{ label: string; stock: number }>) =>
    setF((p) => ({ ...p, sizes: p.sizes.map((s, k) => (k === i ? { ...s, ...patch } : s)) }));

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    const data: ProductForm = {
      ...f,
      name: f.name.trim(),
      brand: f.brand.trim(),
      colors: colors
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      sizes: f.sizes.filter((s) => s.label.trim()).map((s) => ({ label: s.label.trim(), stock: Math.max(0, Math.round(s.stock)) })),
      compareAtUSD: f.compareAtUSD && f.compareAtUSD > 0 ? f.compareAtUSD : null,
    };
    if (data.name.length < 2 || !data.brand || !(data.priceUSD > 0) || !data.sizes.length) {
      setError('Completa nombre, marca, precio y al menos una talla.');
      return;
    }
    if (data.compareAtUSD && data.compareAtUSD <= data.priceUSD) {
      setError('El precio anterior debe ser mayor que el precio actual (o déjalo vacío).');
      return;
    }
    setSaving(true);
    try {
      await api.admin.saveProduct(data, editing);
      nav('/admin', { state: { saved: data.active && !editing ? 'published' : 'saved' } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    if (!editing) return;
    if (!confirmDel) {
      setConfirmDel(true);
      return;
    }
    try {
      await api.admin.deleteProduct(editing);
      nav('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar.');
    }
  };

  const typeSubs = subs.filter((s) => s.type === f.category);

  if (loading) return <p className="muted">Cargando producto…</p>;

  return (
    <form className="editor" onSubmit={submit} noValidate>
      <div className="admin-head">
        <div>
          <Link to="/admin" className="link-btn">
            ← Productos
          </Link>
          <h1>{editing ? 'Editar producto' : 'Nuevo producto'}</h1>
        </div>
        <div className="row-btns">
          {editing && (
            <button type="button" className={`btn ${confirmDel ? 'btn-red' : 'btn-outline-dark'}`} onClick={del}>
              <Icon name="trash" size={18} /> {confirmDel ? 'Confirmar: eliminar para siempre' : 'Eliminar'}
            </button>
          )}
          <button type="submit" className="btn btn-dark" disabled={saving || uploading}>
            {saving ? 'Guardando…' : editing ? 'Guardar cambios' : f.active ? 'Publicar en la tienda' : 'Guardar como oculto'}
          </button>
        </div>
      </div>

      {error && (
        <div className="notice bad" role="alert">
          <Icon name="alert" size={20} />
          <p>{error}</p>
        </div>
      )}

      <div className="editor-grid">
        <div className="editor-main">
          <fieldset className="card ed-card">
            <legend>Información</legend>
            <div className="field">
              <label htmlFor="ed-name">Nombre *</label>
              <input id="ed-name" value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={120} required />
            </div>
            <div className="ed-row">
              <div className="field">
                <label htmlFor="ed-brand">Marca *</label>
                <input id="ed-brand" list="brands" value={f.brand} onChange={(e) => set('brand', e.target.value)} maxLength={60} required />
                <datalist id="brands">
                  {brands.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
            </div>
            <div className="ed-row">
              <div className="field">
                <label htmlFor="ed-cat">Tipo de producto *</label>
                <select
                  id="ed-cat"
                  value={f.category}
                  onChange={(e) => setF((p) => ({ ...p, category: e.target.value as StoreCategory, subcategoryId: null }))}
                >
                  {STORE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ed-sub">Categoría</label>
                <select
                  id="ed-sub"
                  value={f.subcategoryId ?? ''}
                  onChange={(e) => set('subcategoryId', e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">Sin categoría</option>
                  {typeSubs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <small>
                  {typeSubs.length ? '' : 'Este tipo aún no tiene categorías. '}
                  <Link to="/admin/categorias">Administrar categorías</Link>
                </small>
              </div>
            </div>
            <div className="field">
              <label htmlFor="ed-desc">Descripción</label>
              <textarea id="ed-desc" rows={5} value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={3000} />
            </div>
            <div className="field">
              <label htmlFor="ed-colors">Colores</label>
              <input id="ed-colors" value={colors} onChange={(e) => setColors(e.target.value)} placeholder="Separados por coma: Rojo, Blanco" />
            </div>
          </fieldset>

          <fieldset className="card ed-card">
            <legend>Fotos</legend>
            <p className="muted">La primera es la portada. JPG, PNG o WebP de máximo 5 MB, hasta 8 fotos.</p>
            <div className="ed-images">
              {f.images.map((src, i) => (
                <figure key={src} className={i === 0 ? 'cover' : ''}>
                  <img src={src} alt={`Foto ${i + 1}`} />
                  {i === 0 && <figcaption>Portada</figcaption>}
                  <div className="ed-img-actions">
                    <button type="button" aria-label="Mover a la izquierda" onClick={() => moveImg(i, -1)} disabled={i === 0}>
                      ←
                    </button>
                    <button type="button" aria-label="Mover a la derecha" onClick={() => moveImg(i, 1)} disabled={i === f.images.length - 1}>
                      →
                    </button>
                    <button type="button" aria-label="Quitar foto" onClick={() => set('images', f.images.filter((_, k) => k !== i))}>
                      ✕
                    </button>
                  </div>
                </figure>
              ))}
              {f.images.length < 8 && (
                <button type="button" className="ed-add-img" onClick={() => fileInput.current?.click()} disabled={uploading}>
                  {uploading ? <span className="spinner dark" aria-hidden="true" /> : <Icon name="upload" size={26} />}
                  {uploading ? 'Subiendo…' : 'Subir fotos'}
                </button>
              )}
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={onFiles} />
            </div>
          </fieldset>

          <fieldset className="card ed-card">
            <legend>Tallas y stock</legend>
            <div className="ed-presets">
              <span className="muted">Rellenar con:</span>
              {PRESETS.map((p) => (
                <button key={p.label} type="button" className="chip" onClick={() => set('sizes', p.sizes.map((label) => ({ label, stock: 0 })))}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="ed-sizes">
              {f.sizes.map((s, i) => (
                <div key={i} className="ed-size">
                  <input aria-label={`Talla ${i + 1}`} value={s.label} onChange={(e) => setSize(i, { label: e.target.value })} maxLength={20} placeholder="Talla" />
                  <input
                    aria-label={`Stock de la talla ${s.label || i + 1}`}
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={s.stock}
                    onChange={(e) => setSize(i, { stock: Number(e.target.value) || 0 })}
                  />
                  <button type="button" className="icon-btn" aria-label="Quitar talla" onClick={() => set('sizes', f.sizes.filter((_, k) => k !== i))}>
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="link-btn" onClick={() => set('sizes', [...f.sizes, { label: '', stock: 0 }])}>
              + Agregar talla
            </button>
          </fieldset>
        </div>

        <aside className="editor-side">
          <fieldset className="card ed-card">
            <legend>Precio</legend>
            <div className="field">
              <label htmlFor="ed-price">Precio (USD) *</label>
              <input id="ed-price" type="number" min={0} step="0.01" inputMode="decimal" value={f.priceUSD || ''} onChange={(e) => set('priceUSD', Number(e.target.value))} />
            </div>
            <div className="field">
              <label htmlFor="ed-compare">Precio anterior (USD)</label>
              <input
                id="ed-compare"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={f.compareAtUSD ?? ''}
                onChange={(e) => set('compareAtUSD', e.target.value ? Number(e.target.value) : null)}
              />
              <small>Solo si de verdad bajó de precio: se muestra tachado con el % de descuento.</small>
            </div>
          </fieldset>
          <fieldset className="card ed-card">
            <legend>Visibilidad</legend>
            <Toggle label="Visible en la tienda" checked={f.active} onChange={(v) => set('active', v)} />
            <Toggle label="Etiqueta «Nuevo»" checked={f.isNew} onChange={(v) => set('isNew', v)} />
            <Toggle label="Destacado en el inicio" checked={f.featured} onChange={(v) => set('featured', v)} />
          </fieldset>
        </aside>
      </div>
    </form>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-ui" aria-hidden="true" />
      {label}
    </label>
  );
}
