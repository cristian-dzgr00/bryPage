import { slugify, type StoreCategory, type Subcategory } from '@bryball/core';
import type { DB } from '../db/database';

interface Row {
  id: number;
  type: string;
  name: string;
  slug: string;
  product_count: number;
}

const toSub = (r: Row): Subcategory => ({ id: r.id, type: r.type as StoreCategory, name: r.name, slug: r.slug, productCount: r.product_count });

/** Error de negocio con estado HTTP (nombre repetido, categoría de otro tipo…). */
export class CategoryError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const SELECT = `SELECT s.id, s.type, s.name, s.slug,
  (SELECT COUNT(*) FROM products p WHERE p.subcategory_id = s.id AND p.active = 1) AS product_count
  FROM subcategories s`;

/** Categorías dentro de cada tipo de producto (Hombre → Camisa, Jean…). */
export class SubcategoriesRepository {
  constructor(private readonly db: DB) {}

  list(type?: string): Subcategory[] {
    const rows = (
      type ? this.db.prepare(`${SELECT} WHERE s.type = ? ORDER BY s.name COLLATE NOCASE`).all(type) : this.db.prepare(`${SELECT} ORDER BY s.type, s.name COLLATE NOCASE`).all()
    ) as unknown as Row[];
    return rows.map(toSub);
  }

  byId(id: number): Subcategory | null {
    const r = this.db.prepare(`${SELECT} WHERE s.id = ?`).get(id) as Row | undefined;
    return r ? toSub(r) : null;
  }

  private assertFree(type: string, slug: string, ignoreId?: number) {
    if (!slug) throw new CategoryError(400, 'invalid_name', 'Escribe un nombre válido.');
    const hit = this.db.prepare('SELECT id FROM subcategories WHERE type = ? AND slug = ?').get(type, slug) as { id: number } | undefined;
    if (hit && hit.id !== ignoreId) throw new CategoryError(409, 'duplicate', 'Ya existe una categoría con ese nombre en este tipo de producto.');
  }

  create(type: StoreCategory, name: string): Subcategory {
    const slug = slugify(name);
    this.assertFree(type, slug);
    const res = this.db.prepare('INSERT INTO subcategories (type, name, slug, created_at) VALUES (?, ?, ?, ?)').run(type, name, slug, new Date().toISOString());
    return this.byId(Number(res.lastInsertRowid))!;
  }

  rename(id: number, name: string): Subcategory | null {
    const cur = this.byId(id);
    if (!cur) return null;
    const slug = slugify(name);
    this.assertFree(cur.type, slug, id);
    this.db.prepare('UPDATE subcategories SET name = ?, slug = ? WHERE id = ?').run(name, slug, id);
    return this.byId(id);
  }

  /** Borra la categoría; sus productos quedan sin categoría (no se borran). */
  remove(id: number): boolean {
    return this.db.prepare('DELETE FROM subcategories WHERE id = ?').run(id).changes > 0;
  }

  /** Comprueba que la categoría exista y pertenezca al tipo de producto elegido. */
  assertBelongs(subcategoryId: number | null | undefined, type: string): void {
    if (subcategoryId == null) return;
    const sub = this.byId(subcategoryId);
    if (!sub || sub.type !== type) throw new CategoryError(400, 'invalid_subcategory', 'La categoría elegida no pertenece a ese tipo de producto.');
  }
}
