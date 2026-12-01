import { Router } from 'express';
import { toPublic, type ProductsRepository } from '../repositories/productsRepository';
import { ProductQuerySchema } from '../schemas';

export function productsRouter(products: ProductsRepository): Router {
  const r = Router();
  r.get('/', (req, res) => {
    const q = ProductQuerySchema.parse(req.query);
    res.set('Cache-Control', 'public, max-age=30');
    res.json({ items: products.listPublic(q), facets: products.facets() });
  });
  r.get('/:slug', (req, res) => {
    const p = products.bySlug(String(req.params.slug));
    if (!p) {
      res.status(404).json({ error: 'not_found', message: 'Producto no encontrado' });
      return;
    }
    res.json(toPublic(p));
  });
  return r;
}
