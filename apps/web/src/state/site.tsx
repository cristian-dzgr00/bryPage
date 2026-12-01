import { createContext, useContext, type ReactNode } from 'react';
import { useSiteConfig, type SiteConfig } from '../hooks/useSiteConfig';

const SiteCtx = createContext<SiteConfig | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  return <SiteCtx.Provider value={useSiteConfig()}>{children}</SiteCtx.Provider>;
}

export function useSite(): SiteConfig {
  const v = useContext(SiteCtx);
  if (!v) throw new Error('useSite debe usarse dentro de SiteProvider');
  return v;
}
