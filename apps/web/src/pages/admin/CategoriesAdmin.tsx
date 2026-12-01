import { STORE_CATEGORIES, type StoreCategory, type Subcategory } from '@bryball/core';
import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { api, ApiError } from '../../lib/api';

/** Categorías de cada tipo de producto (Hombre → Camisa, Jean, Hoodie…): crear, renombrar y eliminar. */
export function CategoriesAdmin() {
  const [type, setType] = useState<StoreCategory>('hombre');
  const [subs, setSubs] = useState<Subcategory[] | null>(null);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () =>
    api.admin
      .categories()
      .then(setSubs)
      .catch((e: Error) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      await load();
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo completar la acción.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError('Escribe un nombre de al menos 2 letras.');
    if (await run(() => api.admin.createCategory(type, name.trim()))) setName('');
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (await run(() => api.admin.renameCategory(editing.id, editing.name.trim()))) setEditing(null);
  };

  const del = async (s: Subcategory) => {
    if (confirmDel !== s.id) return setConfirmDel(s.id);
    await run(() => api.admin.deleteCategory(s.id));
    setConfirmDel(null);
  };

  const list = (subs ?? []).filter((s) => s.type === type);
  const label = STORE_CATEGORIES.find((c) => c.id === type)!.label;

  return (
    <section className="cats-admin">
      <div className="admin-head">
        <div>
          <h1>Categorías</h1>
          <p className="muted">Cada tipo de producto tiene sus propias categorías. Los clientes las usan para filtrar la tienda.</p>
        </div>
      </div>

      <div className="cat-tabs" role="tablist" aria-label="Tipo de producto">
        {STORE_CATEGORIES.map((c) => {
          const n = (subs ?? []).filter((s) => s.type === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={type === c.id}
              className={type === c.id ? 'on' : ''}
              onClick={() => {
                setType(c.id);
                setEditing(null);
                setConfirmDel(null);
                setError('');
              }}
            >
              {c.label} <span>{n}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="notice bad" role="alert">
          <Icon name="alert" size={20} />
          <p>{error}</p>
        </div>
      )}

      <div className="card ed-card">
        <form className="cat-add" onSubmit={add}>
          <label htmlFor="cat-new" className="sr-only">
            Nueva categoría para {label}
          </label>
          <input id="cat-new" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={`Nueva categoría de ${label} (ej. Hoodie)`} />
          <button type="submit" className="btn btn-red" disabled={busy}>
            <Icon name="plus" size={18} /> Agregar
          </button>
        </form>

        {subs === null && <p className="muted">Cargando…</p>}
        {subs && list.length === 0 && <p className="muted">{label} aún no tiene categorías. Agrega la primera arriba.</p>}
        {list.length > 0 && (
          <ul className="cat-list">
            {list.map((s) => (
              <li key={s.id}>
                {editing?.id === s.id ? (
                  <form className="cat-edit" onSubmit={save}>
                    <label htmlFor={`cat-${s.id}`} className="sr-only">
                      Nuevo nombre
                    </label>
                    <input id={`cat-${s.id}`} autoFocus value={editing.name} maxLength={40} onChange={(e) => setEditing({ id: s.id, name: e.target.value })} />
                    <button type="submit" className="btn btn-dark sm" disabled={busy}>
                      Guardar
                    </button>
                    <button type="button" className="link-btn" onClick={() => setEditing(null)}>
                      Cancelar
                    </button>
                  </form>
                ) : (
                  <>
                    <div>
                      <strong>{s.name}</strong>
                      <small className="muted">
                        {s.productCount} {s.productCount === 1 ? 'producto publicado' : 'productos publicados'}
                      </small>
                    </div>
                    <div className="row-btns">
                      <button type="button" className="btn btn-outline-dark sm" onClick={() => setEditing({ id: s.id, name: s.name })}>
                        <Icon name="edit" size={16} /> Editar
                      </button>
                      <button type="button" className={`btn sm ${confirmDel === s.id ? 'btn-red' : 'btn-outline-dark'}`} onClick={() => del(s)} disabled={busy}>
                        <Icon name="trash" size={16} />
                        {confirmDel === s.id ? (s.productCount ? 'Confirmar (sus productos quedan sin categoría)' : 'Confirmar') : 'Eliminar'}
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
