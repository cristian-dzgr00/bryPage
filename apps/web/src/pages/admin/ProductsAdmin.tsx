import { categoryLabel, type Product } from '@bryball/core';
import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon } from '../../components/Icon';
import { useAsync } from '../../hooks/useAsync';
import { api } from '../../lib/api';
import { usd } from '../../lib/format';

export function ProductsAdmin() {
  const res = useAsync(() => api.admin.products(), []);
  const [q, setQ] = useState('');
  const saved = (useLocation().state as { saved?: string } | null)?.saved;
  const list = useMemo(() => {
    const all = res.status === 'ok' ? res.data : [];
    const n = q.trim().toLowerCase();
    return n ? all.filter((p) => `${p.name} ${p.brand}`.toLowerCase().includes(n)) : all;
  }, [res, q]);
  const stock = (p: Product) => p.sizes.reduce((s, x) => s + x.stock, 0);

  return (
    <section>
      <div className="admin-head">
        <div>
          <h1>Productos</h1>
          <p className="muted">{res.status === 'ok' ? `${res.data.length} en total · ${res.data.filter((p) => p.active).length} visibles en la tienda` : ' '}</p>
        </div>
        <Link className="btn btn-red" to="/admin/productos/nuevo">
          <Icon name="plus" size={18} /> Nuevo producto
        </Link>
      </div>

      {saved && (
        <div className="notice ok" role="status">
          <Icon name="check" size={20} />
          <p>{saved === 'published' ? 'Producto publicado: ya aparece en la tienda.' : 'Cambios guardados.'}</p>
        </div>
      )}

      <div className="admin-toolbar">
        <label className="admin-search">
          <Icon name="search" size={18} />
          <span className="sr-only">Buscar producto</span>
          <input type="search" placeholder="Buscar por nombre o marca" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {res.status === 'loading' && <p className="muted">Cargando…</p>}
      {res.status === 'error' && <p className="notice bad">{res.error.message}</p>}
      {res.status === 'ok' && res.data.length === 0 && (
        <div className="empty">
          <Icon name="bag" size={40} />
          <h3>Aún no hay productos</h3>
          <p>Crea el primero con sus fotos, tallas y stock.</p>
          <Link className="btn btn-red" to="/admin/productos/nuevo">
            Crear producto
          </Link>
        </div>
      )}
      {list.length > 0 && (
        <div className="card scroll">
          <table className="admin-table stack">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Tipo / categoría</th>
                <th>Precio</th>
                <th>Stock</th>
                <th>Estado</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td data-l="Producto">
                    <div className="admin-prod">
                      {p.images[0] ? <img src={p.images[0]} alt="" /> : <span className="admin-noimg" />}
                      <div>
                        <strong>{p.name}</strong>
                        <small>{p.brand}</small>
                      </div>
                    </div>
                  </td>
                  <td data-l="Producto / categoría">
                    {categoryLabel(p.category)}
                    {p.subcategory && <small className="muted"> · {p.subcategory}</small>}
                  </td>
                  <td data-l="Precio" className="num">
                    {usd(p.priceUSD)}
                  </td>
                  <td data-l="Stock" className={stock(p) === 0 ? 'low' : ''}>
                    {stock(p)}
                  </td>
                  <td data-l="Estado">
                    <span className={`pill ${p.active ? 'zero' : ''}`}>{p.active ? 'Visible' : 'Oculto'}</span>
                  </td>
                  <td>
                    <Link className="btn btn-outline-dark sm" to={`/admin/productos/${p.id}`}>
                      <Icon name="edit" size={16} /> Editar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
