import { CATEGORIES, SERVICE_CONFIG, SHIPPING_CONFIG, STORE_CATEGORIES, TAX_RULES } from '@bryball/core';
import { Router } from 'express';

/** Configuración pública: TRM, tarifas, reglas e info de la tienda, para que el frontend no la duplique. */
export function configRouter(trm: () => number, store: { paymentsEnabled: boolean; whatsapp: string }): Router {
  const r = Router();
  r.get('/', (_req, res) => {
    res.set('Cache-Control', 'public, max-age=60');
    res.json({
      trm: trm(),
      service: SERVICE_CONFIG,
      shipping: SHIPPING_CONFIG,
      taxRules: TAX_RULES,
      categories: CATEGORIES,
      store: { ...store, categories: STORE_CATEGORIES },
    });
  });
  return r;
}
