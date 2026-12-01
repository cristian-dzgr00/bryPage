import { useEffect } from 'react';

/**
 * Animaciones al hacer scroll: todo elemento con [data-reveal] aparece cuando entra en pantalla.
 * Variantes: data-reveal="up" (por defecto) | "left" | "right" | "scale".
 * Escalonado: style={{ '--i': n }} retrasa cada elemento n × 90 ms.
 * Si el usuario pide menos movimiento, el contenido se muestra sin animación.
 */
export function useReveal(): void {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;

    const root = document.documentElement;
    root.classList.add('reveal-on');

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
    );

    const observeAll = () => document.querySelectorAll('[data-reveal]:not(.is-visible)').forEach((el) => io.observe(el));
    observeAll();

    // Elementos que aparecen después (p. ej. avisos de la cotización)
    const mo = new MutationObserver(observeAll);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      root.classList.remove('reveal-on');
    };
  }, []);
}

/** Marca en el menú la sección que ocupa la mitad de la pantalla (funciona con secciones apiladas). */
export function useScrollSpy(ids: string[], onChange: (id: string) => void): void {
  useEffect(() => {
    let raf = 0;
    const check = () => {
      const mid = window.innerHeight * 0.5;
      let current = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        // En la pila, la sección de encima es la última cuyo inicio ya pasó la mitad de la pantalla
        const top = el.getBoundingClientRect().top;
        if (top <= mid) current = id;
      }
      onChange(current);
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ids, onChange]);
}
