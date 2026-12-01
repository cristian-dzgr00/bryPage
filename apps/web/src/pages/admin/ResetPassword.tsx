import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon } from '../../components/Icon';
import { Logo } from '../../components/Logo';
import { api, ApiError } from '../../lib/api';

/** Crear una contraseña nueva desde el enlace que llegó al correo. */
export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'checking' | 'ok' | 'invalid' | 'done'>('checking');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return setState('invalid');
    api.admin
      .checkReset(token)
      .then((r) => {
        setEmail(r.email);
        setState('ok');
      })
      .catch(() => setState('invalid'));
  }, [token]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const pass = String(fd.get('password') ?? '');
    setError('');
    if (pass.length < 10) return setError('La contraseña debe tener al menos 10 caracteres.');
    if (pass !== String(fd.get('confirm') ?? '')) return setError('Las contraseñas no coinciden.');
    setBusy(true);
    try {
      await api.admin.reset(token, pass);
      setState('done');
    } catch (err) {
      if (err instanceof ApiError && err.status === 400 && err.body.error === 'invalid_token') setState('invalid');
      else setError(err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit} noValidate>
        <Logo height={70} />
        <h1>Contraseña nueva</h1>
        {state === 'checking' && <p className="muted login-help">Revisando el enlace…</p>}
        {state === 'invalid' && (
          <>
            <div className="notice bad" role="alert">
              <Icon name="alert" size={20} />
              <p>El enlace no es válido o ya venció (dura 30 minutos y sirve una sola vez). Pide uno nuevo desde el inicio de sesión.</p>
            </div>
            <Link className="btn btn-dark" to="/admin">
              Ir a iniciar sesión
            </Link>
          </>
        )}
        {state === 'done' && (
          <>
            <div className="notice ok" role="status">
              <Icon name="check" size={20} />
              <p>Listo: ya puedes entrar con tu contraseña nueva. Por seguridad se cerraron tus sesiones abiertas.</p>
            </div>
            <a className="btn btn-red" href="/admin">
              Iniciar sesión
            </a>
          </>
        )}
        {state === 'ok' && (
          <>
            <p className="muted login-help">
              Cuenta: <strong>{email}</strong>
            </p>
            <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
            <div className="field">
              <label htmlFor="rp-pass">Contraseña nueva</label>
              <input id="rp-pass" name="password" type="password" autoComplete="new-password" maxLength={100} required />
              <small>Mínimo 10 caracteres.</small>
            </div>
            <div className="field">
              <label htmlFor="rp-confirm">Repite la contraseña</label>
              <input id="rp-confirm" name="confirm" type="password" autoComplete="new-password" maxLength={100} required />
            </div>
            {error && (
              <p className="err" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-red" disabled={busy}>
              {busy ? 'Guardando…' : 'Guardar contraseña'}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
