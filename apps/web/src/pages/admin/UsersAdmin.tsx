import { ADMIN_ROLE_LABEL, type AdminRole, type AdminUser } from '@bryball/core';
import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { api, ApiError } from '../../lib/api';

/** Contraseña temporal fácil de dictar: sin letras que se confunden (l, 1, O, 0). */
function tempPassword(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

/** Usuarios del panel: el administrador da acceso a sus trabajadores. */
export function UsersAdmin({ me }: { me: AdminUser }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [newPass, setNewPass] = useState(tempPassword);
  const [role, setRole] = useState<AdminRole>('staff');
  const [editing, setEditing] = useState<{ id: number; name: string; role: AdminRole } | null>(null);
  const [resetFor, setResetFor] = useState<{ id: number; password: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);

  const load = () =>
    api.admin
      .users()
      .then(setUsers)
      .catch((e: Error) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);

  const run = async (fn: () => Promise<unknown>, ok = '') => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      await fn();
      await load();
      if (ok) setInfo(ok);
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo completar la acción.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const create = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const name = String(fd.get('name') ?? '').trim();
    const email = String(fd.get('email') ?? '').trim();
    if (name.length < 2) return setError('Escribe el nombre.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Escribe un correo válido.');
    if (newPass.length < 10) return setError('La contraseña debe tener al menos 10 caracteres.');
    const ok = await run(
      () => api.admin.createUser({ name, email, role, password: newPass }),
      `Usuario creado. Entrega a ${name} su correo (${email.toLowerCase()}) y la contraseña ${newPass}; podrá cambiarla en Configuración.`,
    );
    if (ok) {
      form.reset();
      setRole('staff');
      setNewPass(tempPassword());
    }
  };

  return (
    <section className="users-admin">
      <div className="admin-head">
        <div>
          <h1>Usuarios</h1>
          <p className="muted">Personas que pueden entrar al panel. Los trabajadores manejan productos, categorías, clientes y pedidos; no ven Usuarios ni Ajustes.</p>
        </div>
      </div>

      {error && (
        <div className="notice bad" role="alert">
          <Icon name="alert" size={20} />
          <p>{error}</p>
        </div>
      )}
      {info && (
        <div className="notice ok" role="status">
          <Icon name="check" size={20} />
          <p>{info}</p>
        </div>
      )}

      <form className="card ed-card user-new" onSubmit={create} noValidate>
        <legend>Agregar trabajador</legend>
        <div className="ed-row">
          <div className="field">
            <label htmlFor="us-name">Nombre</label>
            <input id="us-name" name="name" maxLength={80} autoComplete="off" />
          </div>
          <div className="field">
            <label htmlFor="us-email">Correo</label>
            <input id="us-email" name="email" type="email" maxLength={120} autoComplete="off" />
          </div>
        </div>
        <div className="ed-row">
          <div className="field">
            <label htmlFor="us-role">Rol</label>
            <select id="us-role" value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
              <option value="staff">Trabajador</option>
              <option value="owner">Administrador (acceso total)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="us-pass">Contraseña temporal</label>
            <div className="pass-row">
              <input id="us-pass" value={newPass} onChange={(e) => setNewPass(e.target.value)} maxLength={100} autoComplete="new-password" />
              <button type="button" className="btn btn-outline-dark sm" onClick={() => setNewPass(tempPassword())}>
                Generar
              </button>
            </div>
          </div>
        </div>
        <button type="submit" className="btn btn-red" disabled={busy}>
          <Icon name="plus" size={18} /> Crear usuario
        </button>
      </form>

      <div className="card ed-card">
        <legend>Usuarios con acceso</legend>
        {users === null && <p className="muted">Cargando…</p>}
        <ul className="cat-list">
          {(users ?? []).map((u) => {
            const self = u.id === me.id;
            return (
              <li key={u.id} className={u.active ? '' : 'is-off'}>
                {editing?.id === u.id ? (
                  <form
                    className="cat-edit"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (await run(() => api.admin.updateUser(u.id, { name: editing.name.trim(), role: editing.role, active: u.active }))) setEditing(null);
                    }}
                  >
                    <input aria-label="Nombre" value={editing.name} maxLength={80} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                    <select aria-label="Rol" value={editing.role} disabled={self} onChange={(e) => setEditing({ ...editing, role: e.target.value as AdminRole })}>
                      <option value="staff">Trabajador</option>
                      <option value="owner">Administrador</option>
                    </select>
                    <button type="submit" className="btn btn-dark sm" disabled={busy}>
                      Guardar
                    </button>
                    <button type="button" className="link-btn" onClick={() => setEditing(null)}>
                      Cancelar
                    </button>
                  </form>
                ) : resetFor?.id === u.id ? (
                  <form
                    className="cat-edit"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (resetFor.password.length < 10) return setError('La contraseña debe tener al menos 10 caracteres.');
                      const pass = resetFor.password;
                      if (await run(() => api.admin.resetUserPassword(u.id, pass), `Nueva contraseña de ${u.name}: ${pass}. Sus sesiones abiertas se cerraron.`)) setResetFor(null);
                    }}
                  >
                    <input aria-label={`Nueva contraseña de ${u.name}`} value={resetFor.password} maxLength={100} onChange={(e) => setResetFor({ ...resetFor, password: e.target.value })} />
                    <button type="submit" className="btn btn-dark sm" disabled={busy}>
                      Guardar contraseña
                    </button>
                    <button type="button" className="link-btn" onClick={() => setResetFor(null)}>
                      Cancelar
                    </button>
                  </form>
                ) : (
                  <>
                    <div>
                      <strong>
                        {u.name} {self && <em className="you">(tú)</em>}
                      </strong>
                      <small className="muted">{u.email}</small>
                      <span className="user-tags">
                        <span className={`pill ${u.role === 'owner' ? '' : 'zero'}`}>{ADMIN_ROLE_LABEL[u.role]}</span>
                        {!u.active && <span className="pill off">Sin acceso</span>}
                        {u.resetRequested && <span className="pill warn-pill" title="Si no le llegó el correo, usa «Nueva contraseña».">Pidió recuperar contraseña</span>}
                      </span>
                    </div>
                    <div className="row-btns">
                      <button type="button" className="btn btn-outline-dark sm" onClick={() => (setEditing({ id: u.id, name: u.name, role: u.role }), setConfirmDel(null))}>
                        <Icon name="edit" size={16} /> Editar
                      </button>
                      {!self && (
                        <>
                          <button type="button" className="btn btn-outline-dark sm" onClick={() => (setResetFor({ id: u.id, password: tempPassword() }), setConfirmDel(null))}>
                            <Icon name="lock" size={16} /> Nueva contraseña
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-dark sm"
                            disabled={busy}
                            onClick={() => run(() => api.admin.updateUser(u.id, { name: u.name, role: u.role, active: !u.active }), u.active ? `${u.name} ya no puede entrar al panel.` : `${u.name} puede volver a entrar.`)}
                          >
                            {u.active ? 'Quitar acceso' : 'Dar acceso'}
                          </button>
                          <button
                            type="button"
                            className={`btn sm ${confirmDel === u.id ? 'btn-red' : 'btn-outline-dark'}`}
                            disabled={busy}
                            onClick={async () => {
                              if (confirmDel !== u.id) return setConfirmDel(u.id);
                              await run(() => api.admin.deleteUser(u.id), `${u.name} fue eliminado.`);
                              setConfirmDel(null);
                            }}
                          >
                            <Icon name="trash" size={16} /> {confirmDel === u.id ? 'Confirmar' : 'Eliminar'}
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
