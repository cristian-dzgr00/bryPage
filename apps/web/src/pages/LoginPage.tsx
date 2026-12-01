import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Icon } from '../components/Icon';
import { usePageMeta } from '../hooks/usePageMeta';
import { ApiError } from '../lib/api';
import { useAccount } from '../state/account';

/** Solo se permite volver a rutas internas de la tienda. */
const safeBack = (v: string | null) => (v && v.startsWith('/') && !v.startsWith('//') ? v : '/cuenta');

/** Ingreso y registro de clientes. */
export function LoginPage() {
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>(params.get('modo') === 'registro' ? 'register' : 'login');
  usePageMeta(`${mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'} · BryBall`);
  const { status, login, register } = useAccount();
  const nav = useNavigate();
  const back = safeBack(params.get('volver'));
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (status === 'in') nav(back, { replace: true });
  }, [status, back, nav]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get('email') ?? '').trim();
    const password = String(fd.get('password') ?? '');
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Escribe un correo válido.');
    if (mode === 'register') {
      const name = String(fd.get('name') ?? '').trim();
      const phone = String(fd.get('phone') ?? '').trim();
      if (name.length < 3) return setError('Escribe tu nombre completo.');
      if (phone && !/^[0-9+\s()-]{7,20}$/.test(phone)) return setError('Escribe un celular válido.');
      if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
      if (password !== String(fd.get('password2') ?? '')) return setError('Las contraseñas no coinciden.');
    } else if (!password) return setError('Escribe tu contraseña.');
    setSending(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register({ name: String(fd.get('name')).trim(), email, phone: String(fd.get('phone') ?? '').trim(), password });
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 429 ? 'Demasiados intentos. Espera unos minutos.' : err.message) : 'No pudimos conectarnos. Intenta otra vez.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="auth wrap">
      <div className="auth-card card">
        <div className="auth-tabs" role="tablist" aria-label="Acceso de clientes">
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'on' : ''} onClick={() => (setMode('login'), setError(''))}>
            Iniciar sesión
          </button>
          <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'on' : ''} onClick={() => (setMode('register'), setError(''))}>
            Crear cuenta
          </button>
        </div>
        <h1>{mode === 'login' ? 'Hola de nuevo' : 'Crea tu cuenta'}</h1>
        <p className="muted">
          {mode === 'login' ? 'Entra para ver tu bolsa guardada y tus pedidos.' : 'Tu bolsa se guarda en tu cuenta y verás todas tus compras en un solo lugar.'}
        </p>

        <form className="auth-form" onSubmit={submit} noValidate key={mode}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="au-name">Nombre completo</label>
              <input id="au-name" name="name" autoComplete="name" maxLength={100} required />
            </div>
          )}
          <div className="field">
            <label htmlFor="au-email">Correo</label>
            <input id="au-email" name="email" type="email" inputMode="email" autoComplete="email" maxLength={120} required />
          </div>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="au-phone">Celular (opcional)</label>
              <input id="au-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} />
            </div>
          )}
          <div className="field">
            <label htmlFor="au-pass">Contraseña</label>
            <input id="au-pass" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} maxLength={100} required />
            {mode === 'register' && <small>Mínimo 8 caracteres.</small>}
          </div>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="au-pass2">Repite la contraseña</label>
              <input id="au-pass2" name="password2" type="password" autoComplete="new-password" maxLength={100} required />
            </div>
          )}

          {error && (
            <div className="notice bad" role="alert">
              <Icon name="alert" size={20} />
              <p>{error}</p>
            </div>
          )}

          <button type="submit" className="btn btn-red" disabled={sending}>
            {sending ? <span className="spinner" aria-hidden="true" /> : <Icon name="user" size={18} />}
            {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </button>
        </form>
        <p className="auth-switch">
          {mode === 'login' ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
          <button type="button" className="link-btn" onClick={() => (setMode(mode === 'login' ? 'register' : 'login'), setError(''))}>
            {mode === 'login' ? 'Créala aquí' : 'Inicia sesión'}
          </button>
        </p>
        <Link to="/tienda" className="link-btn center auth-back">
          Seguir comprando
        </Link>
      </div>
    </div>
  );
}
