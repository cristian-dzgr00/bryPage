import { useEffect, useState } from 'react';
import { waLink } from '../content/site';
import { Icon } from './Icon';
import './WhatsAppFab.css';

const KEY = 'bryball.fab.tip';

/** Botón flotante de WhatsApp con una invitación que aparece una sola vez y se puede cerrar. */
export function WhatsAppFab() {
  const href = waLink('Hola BryBall, tengo una pregunta sobre la tienda.');
  const [tip, setTip] = useState(false);
  const show = true;

  useEffect(() => {
    let seen = false;
    try {
      seen = !!sessionStorage.getItem(KEY);
    } catch {
      /* sin almacenamiento */
    }
    const t = seen ? 0 : window.setTimeout(() => setTip(true), 9000);
    return () => clearTimeout(t);
  }, []);

  const closeTip = () => {
    setTip(false);
    try {
      sessionStorage.setItem(KEY, '1');
    } catch {
      /* nada */
    }
  };

  if (!href) return null;
  return (
    <div className={`fab ${show ? 'is-shown' : ''}`}>
      {tip && show && (
        <div className="fab-tip" role="status">
          <button type="button" className="fab-close" onClick={closeTip} aria-label="Cerrar mensaje">
            <Icon name="close" size={14} />
          </button>
          <strong>¿Buscas algo que no encuentras?</strong>
          <span>Te ayudamos a cotizarlo.</span>
        </div>
      )}
      <a className="fab-btn" href={href} target="_blank" rel="noopener noreferrer" aria-label="Escribir a BryBall por WhatsApp" onClick={closeTip}>
        <Icon name="whatsapp" size={30} />
      </a>
    </div>
  );
}
