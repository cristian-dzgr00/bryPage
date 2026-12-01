import { Logo } from '../Logo';

/** Foto de producto con relación fija (sin saltos de diseño) y un respaldo de marca si aún no tiene fotos. */
export function ProductImage({ src, alt, eager = false, className = '' }: { src: string | null | undefined; alt: string; eager?: boolean; className?: string }) {
  return (
    <div className={`pimg ${className}`}>
      {src ? (
        <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
      ) : (
        <div className="pimg-empty" role="img" aria-label={`${alt} (sin foto)`}>
          <Logo variant="shoe" height={72} eager={false} />
        </div>
      )}
    </div>
  );
}
