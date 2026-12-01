import { ADMIN_ROLE_LABEL, type AdminUser } from '@bryball/core';
import { useState, type FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { api, ApiError } from '../../lib/api';

type Msg = { ok: boolean; text: string } | null;

/** Mi cuenta del panel: cambiar el correo o la contraseña con la que entro. */
export function AccountSettings({ user, onChange }: { user: AdminUser; onChange: (u: AdminUser) => void }) {
  const [emailMsg, setEmailMsg] = useState<Msg>(null);
  const [passMsg, setPassMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState<'' | 'email' | 'pass'>('');
  const fail = (err: unknown) => (err instanceof ApiError ? err.message : 'No se pudo conectar con el servidor.');

  const saveEmail = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const email = String(fd.get('email') ?? '').trim();
    setEmailMsg(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setEmailMsg({ ok: false, text: 'Escribe un correo válido.' });
    if (email.toLowerCase() === user.email) return setEmailMsg({ ok: false, text: 'Ese ya es tu correo.' });
    setBusy('email');
    try {
      onChange(await api.admin.changeMyEmail(email, String(fd.get('current') ?? '')));
      form.reset();
      setEmailMsg({ ok: true, text: `Listo: ahora entras con ${email.toLowerCase()}.` });
    } catch (err) {
      setEmailMsg({ ok: false, text: fail(err) });
    } finally {
      setBusy('');
    }
  };

  const savePassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const next = String(fd.get('next') ?? '');
    setPassMsg(null);
    if (next.length < 10) return setPassMsg({ ok: false, text: 'La nueva contraseña debe tener al menos 10 caracteres.' });
    if (next !== String(fd.get('confirm') ?? '')) return setPassMsg({ ok: false, text: 'Las contraseñas nuevas no coinciden.' });
    setBusy('pass');
    try {
      await api.admin.changeMyPassword(String(fd.get('current') ?? ''), next);
      form.reset();
      setPassMsg({ ok: true, text: 'Contraseña cambiada. Se cerró tu sesión en los demás dispositivos.' });
    } catch (err) {
      setPassMsg({ ok: false, text: fail(err) });
    } finally {
      setBusy('');
    }
  };

  const notice = (m: Msg) =>
    m && (
      <div className={`notice ${m.ok ? 'ok' : 'bad'}`} role={m.ok ? 'status' : 'alert'}>
        <Icon name={m.ok ? 'check' : 'alert'} size={20} />
        <p>{m.text}</p>
      </div>
    );

  return (
    <section>
      <div className="admin-head">
        <div>
          <h1>Configuración</h1>
          <p className="muted">
            {user.name !== ADMIN_ROLE_LABEL[user.role] ? `${user.name} · ` : ''}
            {ADMIN_ROLE_LABEL[user.role]} · {user.email}
          </p>
        </div>
      </div>

      <div className="config-grid">
        <form className="card ed-card" onSubmit={saveEmail} noValidate>
          <legend>Cambiar correo</legend>
          <div className="field">
            <label htmlFor="cf-email">Correo nuevo</label>
            <input id="cf-email" name="email" type="email" autoComplete="email" maxLength={120} required />
          </div>
          <div className="field">
            <label htmlFor="cf-email-pass">Contraseña actual</label>
            <input id="cf-email-pass" name="current" type="password" autoComplete="current-password" maxLength={100} required />
            <small>Para confirmar que eres tú.</small>
          </div>
          {notice(emailMsg)}
          <button type="submit" className="btn btn-dark" disabled={busy === 'email'}>
            {busy === 'email' ? 'Guardando…' : 'Cambiar correo'}
          </button>
        </form>

        <form className="card ed-card" onSubmit={savePassword} noValidate>
          <legend>Cambiar contraseña</legend>
          <div className="field">
            <label htmlFor="cf-cur">Contraseña actual</label>
            <input id="cf-cur" name="current" type="password" autoComplete="current-password" maxLength={100} required />
          </div>
          <div className="field">
            <label htmlFor="cf-new">Contraseña nueva</label>
            <input id="cf-new" name="next" type="password" autoComplete="new-password" maxLength={100} required />
            <small>Mínimo 10 caracteres.</small>
          </div>
          <div className="field">
            <label htmlFor="cf-confirm">Repite la contraseña nueva</label>
            <input id="cf-confirm" name="confirm" type="password" autoComplete="new-password" maxLength={100} required />
          </div>
          {notice(passMsg)}
          <button type="submit" className="btn btn-dark" disabled={busy === 'pass'}>
            {busy === 'pass' ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </form>
      </div>
    </section>
  );
}
