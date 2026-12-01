/** Tipos y catálogo compartidos por la tienda (web y API). */

export const STORE_CATEGORIES = [
  { id: 'sneakers', label: 'Sneakers' },
  { id: 'hombre', label: 'Hombre' },
  { id: 'mujer', label: 'Mujer' },
  { id: 'accesorios', label: 'Accesorios' },
  { id: 'tecnologia', label: 'Tecnología' },
  { id: 'belleza', label: 'Belleza' },
] as const;

export type StoreCategory = (typeof STORE_CATEGORIES)[number]['id'];
export const categoryLabel = (id: string): string => STORE_CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** Categoría creada en el panel para un tipo de producto (Hombre → Camisa, Jean, Hoodie…). */
export interface Subcategory {
  id: number;
  type: StoreCategory;
  name: string;
  slug: string;
  /** Productos publicados en esta categoría. */
  productCount: number;
}

export interface SizeStock {
  label: string;
  stock: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: StoreCategory;
  /** Categoría dentro del tipo de producto (p. ej. "Jean" en Hombre); la crea el administrador. */
  subcategoryId: number | null;
  /** Nombre de esa categoría (solo lectura, viene de la base). */
  subcategory: string | null;
  description: string;
  priceUSD: number;
  compareAtUSD: number | null;
  images: string[];
  sizes: SizeStock[];
  colors: string[];
  isNew: boolean;
  featured: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Producto tal como lo ve el público (sin campos internos). */
export type PublicProduct = Omit<Product, 'active' | 'createdAt' | 'updatedAt'> & { inStock: boolean };

export interface CartLine {
  productId: number;
  size: string;
  qty: number;
}

export type OrderStatus = 'pending' | 'paid' | 'rejected' | 'failed' | 'voided';

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pendiente de pago',
  paid: 'Pagado',
  rejected: 'Pago rechazado',
  failed: 'Pago fallido',
  voided: 'Pago anulado',
};

export interface OrderItem {
  productId: number;
  slug: string;
  name: string;
  brand: string;
  size: string;
  qty: number;
  unitUSD: number;
  image: string | null;
}

export interface Customer {
  name: string;
  email: string;
  phone: string;
  documentId?: string;
  /** Departamento de entrega (los pedidos anteriores pueden no tenerlo). */
  department?: string;
  city: string;
  address: string;
  notes?: string;
}

/** Persona con acceso al panel. El administrador maneja todo; el trabajador no ve Usuarios ni Ajustes. */
export type AdminRole = 'owner' | 'staff';
export const ADMIN_ROLE_LABEL: Record<AdminRole, string> = { owner: 'Administrador', staff: 'Trabajador' };

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  createdAt: string;
  /** Pidió recuperar su contraseña y el enlace sigue vigente (solo en la lista del administrador). */
  resetRequested?: boolean;
}

/** Cuenta de cliente (sin contraseña). */
export interface CustomerAccount {
  id: number;
  name: string;
  email: string;
  phone: string;
  documentId: string;
  department: string;
  city: string;
  address: string;
  createdAt: string;
}

/** Cliente visto desde el panel: sus datos y un resumen de sus compras. */
export interface CustomerSummary extends CustomerAccount {
  ordersCount: number;
  paidCount: number;
  paidTotalUSD: number;
  lastOrderAt: string | null;
  cartItems: number;
}

/** Línea de la bolsa guardada en la cuenta, con los datos actuales del producto. */
export interface SavedCartItem extends CartLine {
  slug: string;
  name: string;
  brand: string;
  priceUSD: number;
  image: string | null;
  maxStock: number;
}

export interface Order {
  id: string;
  /** Cliente que hizo la compra (null en pedidos anteriores a las cuentas). */
  customerId: number | null;
  status: OrderStatus;
  customer: Customer;
  items: OrderItem[];
  subtotalUSD: number;
  totalUSD: number;
  trm: number;
  amountCOP: number;
  boldTxId: string | null;
  paymentMethod: string | null;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
}

/** Convierte USD a pesos enteros (Bold exige montos sin decimales). */
export const usdToCop = (usd: number, trm: number): number => Math.round(usd * trm);

export const slugify = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
