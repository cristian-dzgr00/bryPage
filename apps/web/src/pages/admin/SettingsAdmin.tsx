import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../lib/api';
import { cop } from '../../lib/format';

export function SettingsAdmin() {
  const [trm, setTrm] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api.admin
      .settings()
      .then((s) => setTrm(String(s.trm)))
      .catch(() => undefined);
  }, []);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const s = await api.admin.saveSettings(Number(trm));
      setMsg({ ok: true, text: `Guardado: los pagos se cobran con TRM ${cop(s.trm)}.` });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'No se pudo guardar.' });
    }
  };

  return (
    <section>
      <div className="admin-head">
        <h1>Ajustes</h1>
      </div>
      <form className="card ed-card settings" onSubmit={save}>
        <div className="field">
          <label htmlFor="st-trm">TRM para cobrar en pesos (COP por USD)</label>
          <input id="st-trm" type="number" min={1000} max={20000} step="1" value={trm} onChange={(e) => setTrm(e.target.value)} required />
          <small>Los precios se muestran en dólares y Bold cobra en pesos. Actualízala cuando cambie la tasa.</small>
        </div>
        <button type="submit" className="btn btn-dark">
          Guardar
        </button>
        {msg && <p className={`notice ${msg.ok ? 'ok' : 'bad'}`}>{msg.text}</p>}
      </form>
    </section>
  );
}
