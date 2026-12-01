import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router';
import { Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { usePageMeta } from '../../hooks/usePageMeta';
import { api, ApiError } from '../../lib/api';
import { CategoriesAdmin } from './CategoriesAdmin';
import { CustomersAdmin } from './CustomersAdmin';
import { OrdersAdmin } from './OrdersAdmin';
import { ProductEditor } from './ProductEditor';
import { ProductsAdmin } from './ProductsAdmin';
import { SettingsAdmin } from './SettingsAdmin';
import './admin.css';

type Session = { state: 'checking' } | { state: 'out'; disabled?: boolean } | { state: 'in'; email: string };

/** Panel de administración: inicio de sesión y gestión de productos, pedidos y ajustes. */
export default function AdminApp() {
  usePageMeta('Panel · BryBall');
  const [session, setSession] = useState<Session>({ state: 'checking' });

  useEffect(() => {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    api.admin
      .me()
      .then((m) => setSession({ state: 'in', email: m.email }))
      .catch((e) => setSession({ state: 'out', disabled: e instanceof ApiError && e.status === 503 }));
    return () => robots.remove();
  }, []);

  if (session.state === 'checking') return <div className="admin-loading">Cargando panel…</div>;
  if (session.state === 'out') return <Login disabled={session.disabled} onIn={(email) => setSession({ state: 'in', email })} />;

  const logout = async () => {
    await api.admin.logout().catch(() => undefined);
    setSession({ state: 'out' });
  };

  return (
    <div className="admin">
      <aside className="admin-side">
        <Link to="/admin" className="admin-logo" aria-label="Panel BryBall">
          <Logo height={40} />
        </Link>
        <nav aria-label="Panel">
          <NavLink to="/admin" end>
            <Icon name="bag" size={20} /> Productos
          </NavLink>
          <NavLink to="/admin/categorias">
            <Icon name="filter" size={20} /> Categorías
          </NavLink>
          <NavLink to="/admin/clientes">
            <Icon name="user" size={20} /> Clientes
          </NavLink>
          <NavLink to="/admin/pedidos">
            <Icon name="receipt" size={20} /> Pedidos
          </NavLink>
          <NavLink to="/admin/ajustes">
            <Icon name="calculator" size={20} /> Ajustes
          </NavLink>
        </nav>
        <div className="admin-user">
          <span title={session.email}>{session.email}</span>
          <a href="/" target="_blank" rel="noopener">
            Ver tienda
          </a>
          <button type="button" className="link-btn" onClick={logout}>
            <Icon name="logout" size={16} /> Salir
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <Routes>
          <Route index element={<ProductsAdmin />} />
          <Route path="productos/nuevo" element={<ProductEditor />} />
          <Route path="productos/:id" element={<ProductEditor />} />
          <Route path="categorias" element={<CategoriesAdmin />} />
          <Route path="clientes" element={<CustomersAdmin />} />
          <Route path="pedidos" element={<OrdersAdmin />} />
          <Route path="ajustes" element={<SettingsAdmin />} />
        </Routes>
      </main>
    </div>
  );
}

function Login({ onIn, disabled }: { onIn: (email: string) => void; disabled?: boolean }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const r = await api.admin.login(String(fd.get('email')), String(fd.get('password')));
      onIn(r.email);
      nav('/admin');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <Logo height={70} />
        <h1>Panel de BryBall</h1>
        {disabled ? (
          <p className="notice warn">El panel no está configurado en el servidor. Define ADMIN_EMAIL, ADMIN_PASSWORD y SESSION_SECRET.</p>
        ) : (
          <>
            <div className="field">
              <label htmlFor="lg-email">Correo</label>
              <input id="lg-email" name="email" type="email" autoComplete="username" required />
            </div>
            <div className="field">
              <label htmlFor="lg-pass">Contraseña</label>
              <input id="lg-pass" name="password" type="password" autoComplete="current-password" required />
            </div>
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-red" type="submit" disabled={busy}>
              {busy ? 'Entrando…' : 'Entrar'}
            </button>
          </>
        )}
        <Link to="/" className="link-btn">
          Volver a la tienda
        </Link>
      </form>
    </div>
  );
}
