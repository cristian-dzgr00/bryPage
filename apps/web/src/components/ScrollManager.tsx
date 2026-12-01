import { useEffect } from 'react';
import { useLocation } from 'react-router';

/** Al cambiar de página vuelve arriba; si la URL trae #ancla, baja hasta esa sección. */
export function ScrollManager() {
  const { pathname, hash, search } = useLocation();
  useEffect(() => {
    if (hash) {
      const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }), 60);
      return () => clearTimeout(t);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return undefined;
  }, [pathname, hash, search]);
  return null;
}
