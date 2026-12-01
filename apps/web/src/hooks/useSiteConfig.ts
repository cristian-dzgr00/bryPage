import { DEFAULT_TRM } from '@bryball/core';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export interface SiteConfig {
  trm: number;
  paymentsEnabled: boolean;
  source: 'api' | 'local';
}

/** Trae la TRM y el estado de los pagos del servidor; sin API usa valores por defecto. */
export function useSiteConfig(): SiteConfig {
  const [config, setConfig] = useState<SiteConfig>({ trm: DEFAULT_TRM, paymentsEnabled: false, source: 'local' });

  useEffect(() => {
    let alive = true;
    api
      .config()
      .then((c) => alive && setConfig({ trm: c.trm, paymentsEnabled: !!c.store?.paymentsEnabled, source: 'api' }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return config;
}
