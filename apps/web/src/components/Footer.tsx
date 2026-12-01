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
    SITE.instagram && { label: 'Instagram', href: `https://www.instagram.com/${SITE.instagram}` },
    SITE.tiktok && { label: 'TikTok', href: `https://www.tiktok.com/@${SITE.tiktok}` },
  ].filter(Boolean) as { label: string; href: string }[];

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
          {social.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label}
            </a>
          ))}
          <span>{SITE.city}, Colombia</span>
        </div>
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
