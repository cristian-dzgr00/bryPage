import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type DB = DatabaseSync;

const MIGRATIONS: string[] = [
  `CREATE TABLE products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_usd REAL NOT NULL,
    compare_at_usd REAL,
    images TEXT NOT NULL DEFAULT '[]',
    sizes TEXT NOT NULL DEFAULT '[]',
    colors TEXT NOT NULL DEFAULT '[]',
    is_new INTEGER NOT NULL DEFAULT 0,
    featured INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX idx_products_active ON products(active, category, brand);
  CREATE TABLE orders (
    id TEXT PRIMARY KEY,
    access_token TEXT NOT NULL,
    status TEXT NOT NULL,
    customer TEXT NOT NULL,
    items TEXT NOT NULL,
    subtotal_usd REAL NOT NULL,
    total_usd REAL NOT NULL,
    trm REAL NOT NULL,
    amount_cop INTEGER NOT NULL,
    bold_tx_id TEXT,
    payment_method TEXT,
    stock_applied INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    paid_at TEXT
  );
  CREATE INDEX idx_orders_created ON orders(created_at);
  CREATE TABLE webhook_events (id TEXT PRIMARY KEY, received_at TEXT NOT NULL);
  CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
  // v2: categorías por tipo de producto (Hombre → Camisa, Jean…)
  `CREATE TABLE subcategories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (type, slug)
  );
  ALTER TABLE products ADD COLUMN subcategory_id INTEGER REFERENCES subcategories(id) ON DELETE SET NULL;
  CREATE INDEX idx_products_sub ON products(subcategory_id);
  INSERT INTO subcategories (type, name, slug, created_at) VALUES
    ('hombre', 'Camisa', 'camisa', datetime('now')),
    ('hombre', 'Pantalón', 'pantalon', datetime('now')),
    ('hombre', 'Jean', 'jean', datetime('now')),
    ('hombre', 'Camiseta', 'camiseta', datetime('now')),
    ('hombre', 'Hoodie', 'hoodie', datetime('now')),
    ('hombre', 'Correas', 'correas', datetime('now'));`,
  // v3: cuentas de clientes, bolsa guardada y pedidos asociados al cliente
  `CREATE TABLE customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    document_id TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE carts (
    customer_id INTEGER PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
    items TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  );
  ALTER TABLE orders ADD COLUMN customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL;
  CREATE INDEX idx_orders_customer ON orders(customer_id, created_at);`,
  // v4: usuarios del panel (administrador y trabajadores)
  `CREATE TABLE admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner', 'staff')),
    password_hash TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    session_version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  // v5: enlaces para recuperar la contraseña del panel (se guarda solo el hash del token)
  `CREATE TABLE admin_password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  );`,
  // v6: departamento en los datos de entrega del cliente
  `ALTER TABLE customers ADD COLUMN department TEXT NOT NULL DEFAULT '';`,
];

/** Abre la base SQLite (archivo o ':memory:') y aplica las migraciones pendientes. */
export function openDatabase(file: string): DB {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
  const version = (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.exec('BEGIN');
    try {
      db.exec(MIGRATIONS[v]!);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  return db;
}

/** Ejecuta `fn` dentro de una transacción. */
export function tx<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
