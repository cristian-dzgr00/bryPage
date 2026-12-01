import { slugify, type Product, type PublicProduct, type SizeStock, type StoreCategory } from '@bryball/core';
import type { DB } from '../db/database';

interface Row {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory_id: number | null;
  sub_name: string | null;
  description: string;
  price_usd: number;
  compare_at_usd: number | null;
  images: string;
  sizes: string;
  colors: string;
  is_new: number;
  featured: number;
  active: number;
  created_at: string;
  updated_at: string;
}

const toProduct = (r: Row): Product => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  brand: r.brand,
  category: r.category as StoreCategory,
  subcategoryId: r.subcategory_id ?? null,
  subcategory: r.sub_name ?? null,
  description: r.description,
  priceUSD: r.price_usd,
  compareAtUSD: r.compare_at_usd,
  images: JSON.parse(r.images) as string[],
  sizes: JSON.parse(r.sizes) as SizeStock[],
  colors: JSON.parse(r.colors) as string[],
  isNew: !!r.is_new,
  featured: !!r.featured,
  active: !!r.active,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export const toPublic = (p: Product): PublicProduct => {
  const { active: _a, createdAt: _c, updatedAt: _u, ...rest } = p;
  return { ...rest, inStock: p.sizes.some((s) => s.stock > 0) };
};

export type ProductInput = Omit<Product, 'id' | 'slug' | 'subcategory' | 'createdAt' | 'updatedAt'> & { slug?: string };

/** Productos con el nombre de su categoría. */
const SELECT = 'SELECT p.*, s.name AS sub_name FROM products p LEFT JOIN subcategories s ON s.id = p.subcategory_id';

export interface ProductQuery {
  q?: string;
  category?: string | string[];
  /** Ids de categorías (subcategorías). */
  sub?: number[];
  brand?: string;
  size?: string;
  min?: number;
  max?: number;
  sort?: 'new' | 'price-asc' | 'price-desc';
  featured?: boolean;
  limit?: number;
}

export class ProductsRepository {
  constructor(private readonly db: DB) {}

  private uniqueSlug(base: string, ignoreId?: number): string {
    const root = slugify(base) || 'producto';
    let slug = root;
    for (let i = 2; ; i++) {
      const hit = this.db.prepare('SELECT id FROM products WHERE slug = ?').get(slug) as { id: number } | undefined;
      if (!hit || hit.id === ignoreId) return slug;
      slug = `${root}-${i}`;
    }
  }

  /** Listado público: solo activos, con filtros. Los filtros de talla y texto se resuelven en memoria (catálogo pequeño). */
  listPublic(q: ProductQuery = {}): PublicProduct[] {
    const where = ['p.active = 1'];
    const params: (string | number)[] = [];
    const types = (Array.isArray(q.category) ? q.category : q.category ? [q.category] : []).filter(Boolean);
    const subs = q.sub ?? [];
    if (subs.length) {
      // Por cada tipo con categorías elegidas, solo esas; los demás tipos elegidos se muestran completos.
      const subRows = this.db
        .prepare(`SELECT id, type FROM subcategories WHERE id IN (${subs.map(() => '?').join(', ')})`)
        .all(...subs) as { id: number; type: string }[];
      const withSubs = new Set(subRows.map((r) => r.type));
      const ors: string[] = [];
      if (subRows.length) {
        ors.push(`p.subcategory_id IN (${subRows.map(() => '?').join(', ')})`);
        params.push(...subRows.map((r) => r.id));
      }
      const rest = types.filter((t) => !withSubs.has(t));
      if (rest.length) {
        ors.push(`p.category IN (${rest.map(() => '?').join(', ')})`);
        params.push(...rest);
      }
      where.push(ors.length ? `(${ors.join(' OR ')})` : '0');
    } else if (types.length) {
      where.push(`p.category IN (${types.map(() => '?').join(', ')})`);
      params.push(...types);
    }
    if (q.brand) {
      where.push('p.brand = ? COLLATE NOCASE');
      params.push(q.brand);
    }
    if (q.min !== undefined) {
      where.push('p.price_usd >= ?');
      params.push(q.min);
    }
    if (q.max !== undefined) {
      where.push('p.price_usd <= ?');
      params.push(q.max);
    }
    if (q.featured) where.push('p.featured = 1');
    const order = q.sort === 'price-asc' ? 'p.price_usd ASC' : q.sort === 'price-desc' ? 'p.price_usd DESC' : 'p.is_new DESC, p.created_at DESC';
    const rows = this.db.prepare(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY ${order}`).all(...params) as unknown as Row[];
    let list = rows.map(toProduct);
    if (q.size) list = list.filter((p) => p.sizes.some((s) => s.label.toLowerCase() === q.size!.toLowerCase() && s.stock > 0));
    if (q.q) {
      const needle = q.q.toLowerCase();
      list = list.filter((p) => `${p.name} ${p.brand} ${p.description}`.toLowerCase().includes(needle));
    }
    return list.slice(0, q.limit ?? 200).map(toPublic);
  }

  /** Marcas, tallas y rango de precios disponibles, para los filtros de la tienda. */
  facets(): { brands: string[]; sizes: string[]; categories: string[]; minPrice: number; maxPrice: number } {
    const list = (this.db.prepare(`${SELECT} WHERE p.active = 1`).all() as unknown as Row[]).map(toProduct);
    const sizes = new Set<string>();
    list.forEach((p) => p.sizes.forEach((s) => s.stock > 0 && sizes.add(s.label)));
    const prices = list.map((p) => p.priceUSD);
    return {
      brands: [...new Set(list.map((p) => p.brand))].sort((a, b) => a.localeCompare(b)),
      sizes: [...sizes],
      categories: [...new Set(list.map((p) => p.category))],
      minPrice: prices.length ? Math.floor(Math.min(...prices)) : 0,
      maxPrice: prices.length ? Math.ceil(Math.max(...prices)) : 0,
    };
  }

  bySlug(slug: string, includeInactive = false): Product | null {
    const r = this.db.prepare(`${SELECT} WHERE p.slug = ?${includeInactive ? '' : ' AND p.active = 1'}`).get(slug) as Row | undefined;
    return r ? toProduct(r) : null;
  }

  byId(id: number): Product | null {
    const r = this.db.prepare(`${SELECT} WHERE p.id = ?`).get(id) as Row | undefined;
    return r ? toProduct(r) : null;
  }

  byIds(ids: number[]): Map<number, Product> {
    if (!ids.length) return new Map();
    const rows = this.db.prepare(`${SELECT} WHERE p.id IN (${ids.map(() => '?').join(',')})`).all(...ids) as unknown as Row[];
    return new Map(rows.map((r) => [r.id, toProduct(r)]));
  }

  listAll(): Product[] {
    return (this.db.prepare(`${SELECT} ORDER BY p.created_at DESC`).all() as unknown as Row[]).map(toProduct);
  }

  create(input: ProductInput): Product {
    const now = new Date().toISOString();
    const slug = this.uniqueSlug(input.slug || `${input.brand} ${input.name}`);
    const res = this.db
      .prepare(
        `INSERT INTO products (slug, name, brand, category, subcategory_id, description, price_usd, compare_at_usd, images, sizes, colors, is_new, featured, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        slug,
        input.name,
        input.brand,
        input.category,
        input.subcategoryId ?? null,
        input.description,
        input.priceUSD,
        input.compareAtUSD,
        JSON.stringify(input.images),
        JSON.stringify(input.sizes),
        JSON.stringify(input.colors),
        input.isNew ? 1 : 0,
        input.featured ? 1 : 0,
        input.active ? 1 : 0,
        now,
        now,
      );
    return this.byId(Number(res.lastInsertRowid))!;
  }

  update(id: number, input: ProductInput): Product | null {
    if (!this.byId(id)) return null;
    const slug = this.uniqueSlug(input.slug || `${input.brand} ${input.name}`, id);
    this.db
      .prepare(
        `UPDATE products SET slug = ?, name = ?, brand = ?, category = ?, subcategory_id = ?, description = ?, price_usd = ?, compare_at_usd = ?, images = ?, sizes = ?, colors = ?,
         is_new = ?, featured = ?, active = ?, updated_at = ? WHERE id = ?`,
      )
      .run(
        slug,
        input.name,
        input.brand,
        input.category,
        input.subcategoryId ?? null,
        input.description,
        input.priceUSD,
        input.compareAtUSD,
        JSON.stringify(input.images),
        JSON.stringify(input.sizes),
        JSON.stringify(input.colors),
        input.isNew ? 1 : 0,
        input.featured ? 1 : 0,
        input.active ? 1 : 0,
        new Date().toISOString(),
        id,
      );
    return this.byId(id);
  }

  remove(id: number): boolean {
    return this.db.prepare('DELETE FROM products WHERE id = ?').run(id).changes > 0;
  }

  /** Descuenta stock de una talla (nunca por debajo de 0). */
  decrementStock(id: number, size: string, qty: number): void {
    const p = this.byId(id);
    if (!p) return;
    const sizes = p.sizes.map((s) => (s.label === size ? { ...s, stock: Math.max(0, s.stock - qty) } : s));
    this.db.prepare('UPDATE products SET sizes = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(sizes), new Date().toISOString(), id);
  }
}
