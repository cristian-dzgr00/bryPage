import { STORE_CATEGORIES } from '@bryball/core';
import { Link } from 'react-router';
import { SITE, waLink } from '../content/site';
import { Icon } from './Icon';
import { Logo } from './Logo';
import './Footer.css';

export function Footer() {
  const wa = waLink('Hola BryBall, quiero más información.');
  const year = new Date().getFullYear();
  const social = [
    SITE.instagram && { label: 'Instagram', href: SITE.instagram, icon: 'instagram' as const },
    SITE.facebook && { label: 'Facebook', href: SITE.facebook, icon: 'facebook' as const },
    SITE.tiktok && { label: 'TikTok', href: SITE.tiktok, icon: 'tiktok' as const },
  ].filter(Boolean) as { label: string; href: string; icon: 'instagram' | 'facebook' | 'tiktok' }[];

  return (
    <footer className="ftr">
      <div className="wrap ftr-cta">
        <div>
          <h2>¿Buscas algo que no está en la tienda?</h2>
          <p>Mándanos el enlace y te decimos cuánto cuesta traerlo de Estados Unidos.</p>
        </div>
        <div className="ftr-cta-btns">
          {wa && (
            <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={20} /> WhatsApp
            </a>
          )}
        </div>
      </div>

      <div className="wrap ftr-grid">
        <div className="ftr-brand">
          <Logo height={70} eager={false} />
          <p>{SITE.description}</p>
        </div>

        <nav aria-label="Tienda">
          <h3>Tienda</h3>
          <Link to="/tienda">Todos los productos</Link>
          {STORE_CATEGORIES.map((c) => (
            <Link key={c.id} to={`/tienda?categoria=${c.id}`}>
              {c.label}
            </Link>
          ))}
        </nav>

        <div>
          <h3>Contacto</h3>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer">
              WhatsApp {SITE.whatsappDisplay}
            </a>
          )}
          {SITE.email && <a href={`mailto:${SITE.email}`}>{SITE.email}</a>}
          <span>{SITE.city}, Colombia</span>
        </div>

        {social.length > 0 && (
          <div>
            <h3>Síguenos</h3>
            {social.map((s) => (
              <a key={s.label} className="ftr-social" href={s.href} target="_blank" rel="noopener noreferrer">
                <Icon name={s.icon} size={20} /> {s.label}
              </a>
            ))}
          </div>
        )}
      </div>

      <div className="wrap ftr-bottom">
        <span>
          © {year} {SITE.brandFull}
        </span>
        <span className="ftr-pay">
          <Icon name="lock" size={16} /> Pagos procesados por Bold
        </span>
        <Link to="/admin" className="ftr-admin" rel="nofollow">
          Administrador
        </Link>
      </div>
    </footer>
  );
}
