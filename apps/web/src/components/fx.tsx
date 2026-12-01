import { Fragment, useEffect, useRef, useState, type CSSProperties, type ElementType } from 'react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/** Título que aparece palabra por palabra cuando entra en pantalla. `accent` marca palabras en rojo. */
export function SplitTitle({
  as: Tag = 'h2',
  text,
  id,
  className = '',
  accent = [],
}: {
  as?: ElementType;
  text: string;
  id?: string;
  className?: string;
  accent?: string[];
}) {
  const words = text.split(' ');
  const clean = (w: string) => w.replace(/[.,¿?¡!]/g, '');
  return (
    <Tag id={id} className={`split ${className}`} data-reveal="words" aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={`${w}-${i}`}>
          <span className={`w ${accent.includes(clean(w)) ? 'accent' : ''}`} aria-hidden="true">
            <span style={{ '--i': i } as CSSProperties}>{w}</span>
          </span>
          {i < words.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </Tag>
  );
}

/** Interpola suavemente entre el valor anterior y el nuevo (total de la cotización). */
export function useTweened(value: number, duration = 500): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    if (reduced()) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const cur = start + (value - start) * easeOut(p);
      from.current = cur;
      setShown(cur);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return shown;
}
