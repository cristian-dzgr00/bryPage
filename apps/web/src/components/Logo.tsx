const base = import.meta.env.BASE_URL;

/** Logo de BryBall Importaciones. `variant="shoe"` usa solo el tenis. */
export function Logo({ height = 40, variant = 'full', eager = true }: { height?: number; variant?: 'full' | 'shoe'; eager?: boolean }) {
  if (variant === 'shoe') {
    return <img className="logo-img" src={`${base}shoe.webp`} alt="BryBall" width={height} height={height} loading={eager ? 'eager' : 'lazy'} decoding="async" />;
  }
  const width = Math.round((height * 624) / 349);
  const small = height <= 90;
  return (
    <picture>
      <source srcSet={`${base}${small ? 'logo-sm' : 'logo'}.webp`} type="image/webp" />
      <img
        className="logo-img"
        src={`${base}${small ? 'logo-sm' : 'logo'}.png`}
        alt="BryBall Importaciones"
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </picture>
  );
}
