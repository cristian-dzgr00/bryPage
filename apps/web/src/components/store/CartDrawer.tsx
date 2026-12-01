import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { usd } from '../../lib/format';
import { useCart } from '../../state/cart';
import { Icon } from '../Icon';
import { ProductImage } from './ProductImage';

/** Panel lateral de la bolsa. Se abre al agregar un producto. */
export function CartDrawer() {
  const { items, drawerOpen, closeDrawer, setQty, remove, subtotal, count } = useCart();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeDrawer();
    addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [drawerOpen, closeDrawer]);

  return (
    <div className={`drawer ${drawerOpen ? 'is-open' : ''}`} aria-hidden={!drawerOpen}>
      <button type="button" className="drawer-scrim" tabIndex={-1} aria-label="Cerrar bolsa" onClick={closeDrawer} />
      <div className="drawer-panel" role="dialog" aria-modal="true" aria-labelledby="drawer-title" ref={panel} tabIndex={-1}>
        <div className="drawer-head">
          <h2 id="drawer-title">
            Tu bolsa <span className="num">({count})</span>
          </h2>
          <button type="button" className="icon-btn" onClick={closeDrawer} aria-label="Cerrar bolsa">
            <Icon name="close" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="drawer-empty">
            <Icon name="bag" size={40} />
            <p>Tu bolsa está vacía.</p>
            <Link className="btn btn-dark" to="/tienda" onClick={closeDrawer}>
              Ir a la tienda
            </Link>
          </div>
        ) : (
          <>
            <ul className="drawer-list">
              {items.map((i) => (
                <li key={`${i.productId}-${i.size}`}>
                  <Link to={`/producto/${i.slug}`} onClick={closeDrawer} className="drawer-thumb">
                    <ProductImage src={i.image} alt={i.name} />
                  </Link>
                  <div className="drawer-info">
                    <span className="pcard-brand">{i.brand}</span>
                    <strong>{i.name}</strong>
                    <span className="drawer-size">Talla {i.size}</span>
                    <div className="qty">
                      <button type="button" aria-label="Quitar una unidad" onClick={() => setQty(i.productId, i.size, i.qty - 1)}>
                        −
                      </button>
                      <span className="num" aria-live="polite">
                        {i.qty}
                      </span>
                      <button type="button" aria-label="Agregar una unidad" disabled={i.qty >= i.maxStock} onClick={() => setQty(i.productId, i.size, i.qty + 1)}>
                        +
                      </button>
                    </div>
                  </div>
                  <div className="drawer-right">
                    <strong className="num">{usd(i.priceUSD * i.qty)}</strong>
                    <button type="button" className="link-btn" onClick={() => remove(i.productId, i.size)}>
                      Quitar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="drawer-foot">
              <div className="drawer-total">
                <span>Subtotal</span>
                <strong className="num">{usd(subtotal)}</strong>
              </div>
              <Link className="btn btn-red" to="/bolsa" onClick={closeDrawer}>
                Ir a pagar <Icon name="arrow" className="arrow" />
              </Link>
              <button type="button" className="link-btn center" onClick={closeDrawer}>
                Seguir comprando
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
