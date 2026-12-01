import { Link } from 'react-router';
import { usePageMeta } from '../hooks/usePageMeta';

export function NotFoundPage({ what = 'página' }: { what?: string }) {
  usePageMeta('No encontrado · BryBall');
  return (
    <div className="wrap notfound">
      <span className="nf-code">404</span>
      <h1>No encontramos esta {what}</h1>
      <p>Puede que ya no esté disponible o que el enlace tenga un error.</p>
      <div className="row-btns">
        <Link className="btn btn-red" to="/tienda">
          Ir a la tienda
        </Link>
        <Link className="btn btn-outline-dark" to="/">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
