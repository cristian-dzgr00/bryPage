import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icon';

interface Props {
  images: string[];
  index: number;
  alt: string;
  onIndex: (i: number) => void;
  onClose: () => void;
}

/** Foto del producto en grande: flechas, teclado (← → Esc), deslizar en celular y clic afuera para cerrar. */
export function Lightbox({ images, index, alt, onIndex, onClose }: Props) {
  const total = images.length;
  const closeBtn = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const go = (dir: 1 | -1) => onIndex((index + dir + total) % total);

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      prevFocus?.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && total > 1) onIndex((index + 1) % total);
      else if (e.key === 'ArrowLeft' && total > 1) onIndex((index - 1 + total) % total);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [index, total, onClose, onIndex]);

  return createPortal(
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label={`Fotos de ${alt}`}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onTouchStart={(e) => (touchX.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        const start = touchX.current;
        const end = e.changedTouches[0]?.clientX;
        touchX.current = null;
        if (start == null || end == null || Math.abs(end - start) < 40 || total < 2) return;
        go(end < start ? 1 : -1);
      }}
    >
      <button ref={closeBtn} type="button" className="lb-close" aria-label="Cerrar" onClick={onClose}>
        <Icon name="close" size={24} />
      </button>
      <img key={images[index]} className="lb-img" src={images[index]} alt={`${alt} (foto ${index + 1} de ${total})`} onClick={onClose} />
      {total > 1 && (
        <>
          <button type="button" className="lb-nav prev" aria-label="Foto anterior" onClick={() => go(-1)}>
            <Icon name="prev" size={26} />
          </button>
          <button type="button" className="lb-nav next" aria-label="Foto siguiente" onClick={() => go(1)}>
            <Icon name="next" size={26} />
          </button>
          <span className="lb-count num">
            {index + 1} / {total}
          </span>
        </>
      )}
    </div>,
    document.body,
  );
}
