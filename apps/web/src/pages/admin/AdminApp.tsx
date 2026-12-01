import { ADMIN_ROLE_LABEL, type AdminUser } from '@bryball/core';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { usePageMeta } from '../../hooks/usePageMeta';
import { api, ApiError } from '../../lib/api';
import { AccountSettings } from './AccountSettings';
import { CategoriesAdmin } from './CategoriesAdmin';
import { CustomersAdmin } from './CustomersAdmin';
import { OrdersAdmin } from './OrdersAdmin';
import { ResetPassword } from './ResetPassword';
import { ProductEditor } from './ProductEditor';
import { ProductsAdmin } from './ProductsAdmin';
import { SettingsAdmin } from './SettingsAdmin';
import { UsersAdmin } from './UsersAdmin';
import './admin.css';

type Session = { state: 'checking' } | { state: 'out'; disabled?: boolean } | { state: 'in'; user: AdminUser };

/** Panel de administración: inicio de sesión y gestión de productos, pedidos y ajustes. */
export default function AdminApp() {
  usePageMeta('Panel · BryBall');
  const [session, setSession] = useState<Session>({ state: 'checking' });
  const loc = useLocation();

  useEffect(() => {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    api.admin
      .me()
      .then((user) => setSession({ state: 'in', user }))
      .catch((e) => setSession({ state: 'out', disabled: e instanceof ApiError && e.status === 503 }));
    return () => robots.remove();
  }, []);

  // El enlace del correo funciona con o sin sesión iniciada
  if (loc.pathname.replace(/\/$/, '') === '/admin/restablecer') return <ResetPassword />;
  if (session.state === 'checking') return <div className="admin-loading">Cargando panel…</div>;
  if (session.state === 'out') return <Login disabled={session.disabled} onIn={(user) => setSession({ state: 'in', user })} />;

  const user = session.user;
  const owner = user.role === 'owner';
  const setUser = (u: AdminUser) => setSession({ state: 'in', user: u });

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
          {owner && (
            <>
              <NavLink to="/admin/ajustes">
                <Icon name="calculator" size={20} /> Ajustes
              </NavLink>
              <NavLink to="/admin/usuarios">
                <Icon name="shield" size={20} /> Usuarios
              </NavLink>
            </>
          )}
        </nav>
        <div className="admin-user">
          <NavLink to="/admin/configuracion" className="admin-config">
            <Icon name="lock" size={16} /> Configuración
          </NavLink>
          <span title={user.email}>
            <strong>{user.name}</strong>
            {user.name !== ADMIN_ROLE_LABEL[user.role] && ` · ${ADMIN_ROLE_LABEL[user.role]}`}
          </span>
          <span title={user.email}>{user.email}</span>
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
          {owner && <Route path="ajustes" element={<SettingsAdmin />} />}
          {owner && <Route path="usuarios" element={<UsersAdmin me={user} />} />}
          <Route path="configuracion" element={<AccountSettings user={user} onChange={setUser} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function Login({ onIn, disabled }: { onIn: (user: AdminUser) => void; disabled?: boolean }) {
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const switchTo = (m: 'login' | 'forgot') => {
    setMode(m);
    setError('');
    setSent('');
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      if (mode === 'forgot') {
        const email = String(fd.get('email') ?? '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setError('Escribe un correo válido.');
          return;
        }
        setSent((await api.admin.forgot(email)).message);
      } else {
        onIn(await api.admin.login(String(fd.get('email')), String(fd.get('password'))));
        nav('/admin');
      }
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 429 ? 'Demasiados intentos. Espera unos minutos.' : err.message) : 'No se pudo conectar con el servidor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit} noValidate key={mode}>
        <Logo height={70} />
        <h1>{mode === 'login' ? 'Panel de BryBall' : 'Recuperar contraseña'}</h1>
        {disabled ? (
          <p className="notice warn">El panel no está configurado en el servidor. Define ADMIN_EMAIL, ADMIN_PASSWORD y SESSION_SECRET.</p>
        ) : mode === 'forgot' && sent ? (
          <>
            <div className="notice ok" role="status">
              <Icon name="check" size={20} />
              <p>{sent} Revisa también la carpeta de spam. Si no te llega, pídele al administrador una contraseña nueva.</p>
            </div>
            <button type="button" className="btn btn-dark" onClick={() => switchTo('login')}>
              Volver a iniciar sesión
            </button>
          </>
        ) : (
          <>
            {mode === 'forgot' && <p className="muted login-help">Escribe el correo con el que entras al panel y te enviamos un enlace para crear una contraseña nueva.</p>}
            <div className="field">
              <label htmlFor="lg-email">Correo</label>
              <input id="lg-email" name="email" type="email" autoComplete="username" required />
            </div>
            {mode === 'login' && (
              <div className="field">
                <label htmlFor="lg-pass">Contraseña</label>
                <input id="lg-pass" name="password" type="password" autoComplete="current-password" required />
              </div>
            )}
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
            <button className="btn btn-red" type="submit" disabled={busy}>
              {mode === 'login' ? (busy ? 'Entrando…' : 'Entrar') : busy ? 'Enviando…' : 'Enviar enlace'}
            </button>
            <button type="button" className="link-btn login-forgot" onClick={() => switchTo(mode === 'login' ? 'forgot' : 'login')}>
              {mode === 'login' ? '¿Olvidaste tu contraseña?' : 'Volver a iniciar sesión'}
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
