import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { SITE, STORE_NAV, waLink } from '../content/site';
import { useAccount } from '../state/account';
import { useCart } from '../state/cart';
import { Icon } from './Icon';
import { Logo } from './Logo';
import './Header.css';

export function Header() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { count, openDrawer } = useCart();
  const { status, customer } = useAccount();
  const accountTo = customer ? '/cuenta' : '/ingresar';
  const accountLabel = customer ? `Hola, ${customer.name.split(' ')[0]}` : 'Iniciar sesión';
  const loc = useLocation();
  const nav = useNavigate();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  // Cierra menús al cambiar de página
  useEffect(() => {
    setOpen(false);
    setSearch(false);
  }, [loc.pathname, loc.search]);

  useEffect(() => {
    if (search) input.current?.focus();
  }, [search]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  const onSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = new FormData(e.currentTarget).get('q')?.toString().trim();
    nav(q ? `/tienda?q=${encodeURIComponent(q)}` : '/tienda');
  };

  // Activo: compara ruta y categoría
  const isActive = (to: string) => {
    const [path, query] = to.split('?');
    if (loc.pathname !== path) return false;
    const want = new URLSearchParams(query).get('categoria');
    const have = new URLSearchParams(loc.search).get('categoria');
    return want ? want === have : !have;
  };

  const wa = waLink('Hola BryBall, tengo una pregunta sobre la tienda.');

  return (
    <>
      <div className="topbar">
        <p>
          Pagos seguros con Bold
        </p>
      </div>
      <header className={`hdr ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="hdr-in wrap">
          <Link to="/" className="hdr-brand" aria-label={`${SITE.brandFull}, inicio`}>
            <Logo height={46} />
          </Link>

          <nav className="hdr-nav" aria-label="Principal">
            {STORE_NAV.map((n) => (
              <Link key={n.to} to={n.to} className={isActive(n.to) ? 'active' : ''} aria-current={isActive(n.to) ? 'page' : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="hdr-actions">
            <button type="button" className="hdr-icon" aria-label="Buscar" aria-expanded={search} onClick={() => setSearch((s) => !s)}>
              <Icon name="search" size={20} />
            </button>
            {wa && (
              <a className="hdr-icon hdr-wa" href={wa} target="_blank" rel="noopener noreferrer" aria-label="Escribir a BryBall por WhatsApp">
                <Icon name="whatsapp" size={20} />
              </a>
            )}
            <button type="button" className="hdr-bag" onClick={openDrawer} aria-label={`Abrir bolsa, ${count} productos`}>
              <Icon name="bag" size={20} />
              <span className="hdr-bag-label">Bolsa</span>
              <span className={`hdr-bag-count ${count ? 'has' : ''}`} key={count}>
                {count}
              </span>
            </button>
            <Link to={accountTo} className={`hdr-login ${status === 'checking' ? 'is-checking' : ''}`} aria-label={customer ? 'Mi cuenta' : 'Iniciar sesión'}>
              <Icon name="user" size={18} />
              <span>{accountLabel}</span>
            </Link>
            <button
              type="button"
              className="hdr-burger"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
              onClick={() => setOpen((o) => !o)}
            >
              <Icon name={open ? 'close' : 'menu'} />
            </button>
          </div>
        </div>

        {search && (
          <form className="hdr-search wrap" role="search" onSubmit={onSearch}>
            <Icon name="search" size={20} />
            <label htmlFor="site-search" className="sr-only">
              Buscar productos
            </label>
            <input ref={input} id="site-search" name="q" type="search" placeholder="Busca marcas o productos…" maxLength={80} autoComplete="off" />
            <button type="submit" className="btn btn-red">
              Buscar
            </button>
          </form>
        )}

        <div id="mobile-menu" className="mnav" hidden={!open}>
          <nav aria-label="Menú móvil">
            {STORE_NAV.map((n, i) => (
              <Link key={n.to} to={n.to} style={{ animationDelay: `${i * 40}ms` }}>
                {n.label}
                <Icon name="arrow" size={18} />
              </Link>
            ))}
          </nav>
          <Link to={accountTo} className="btn btn-outline">
            <Icon name="user" size={20} /> {customer ? 'Mi cuenta' : 'Iniciar sesión'}
          </Link>
          {wa && (
            <a className="btn btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={20} /> Escribir por WhatsApp
            </a>
          )}
        </div>
      </header>
    </>
  );
}
