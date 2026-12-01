import type { AdminRole, AdminUser, CartLine, Customer, CustomerAccount, CustomerSummary, Order, Product, PublicProduct, QuoteInput, SavedCartItem, StoreCategory, Subcategory } from '@bryball/core';

const BASE = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 10_000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const isForm = init.body instanceof FormData;
  try {
    const res = await fetch(`${BASE}${path}`, {
      credentials: 'same-origin',
      ...init,
      signal: ctrl.signal,
      headers: { ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...init.headers },
    });
    if (res.status === 204) return undefined as T;
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) throw new ApiError(String(body.message ?? 'Error de servidor'), res.status, body);
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

export interface PublicConfig {
  trm: number;
  store: { paymentsEnabled: boolean; whatsapp: string };
}

export interface LeadPayload {
  name: string;
  contact?: string;
  productUrl?: string;
  productName?: string;
  store?: string;
  refPrice?: number;
  quantity?: number;
  size?: string;
  color?: string;
  variant?: string;
  notes?: string;
  quote?: QuoteInput;
}

export interface Facets {
  brands: string[];
  sizes: string[];
  categories: StoreCategory[];
  minPrice: number;
  maxPrice: number;
}

export interface BoldPayment {
  provider: 'bold';
  apiKey: string;
  orderId: string;
  amount: number;
  currency: string;
  description: string;
  integritySignature: string;
  redirectionUrl: string;
}

export type PublicOrder = Order;
export type ProductForm = Omit<Product, 'id' | 'slug' | 'subcategory' | 'createdAt' | 'updatedAt'>;

const qs = (params: Record<string, string | number | undefined>) => {
  const u = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== '' && u.set(k, String(v)));
  const s = u.toString();
  return s ? `?${s}` : '';
};

/** Cabecera que exige el servidor para cambios del panel (protección CSRF). */
const ADMIN = { 'X-BryBall-Admin': '1' };

export const api = {
  config: () => request<PublicConfig>('/config'),
  createLead: (payload: LeadPayload) => request<{ id: string; whatsappUrl: string }>('/leads', { method: 'POST', body: JSON.stringify(payload) }),

  products: (q: Record<string, string | number | undefined> = {}) => request<{ items: PublicProduct[]; facets: Facets }>(`/products${qs(q)}`),
  product: (slug: string) => request<PublicProduct>(`/products/${encodeURIComponent(slug)}`),
  categories: () => request<Subcategory[]>('/categories'),

  checkout: (items: CartLine[], customer: Customer) =>
    request<{ order: PublicOrder; token: string; payment: BoldPayment | null }>('/orders', { method: 'POST', body: JSON.stringify({ items, customer }) }),
  order: (id: string, token: string) => request<PublicOrder>(`/orders/${encodeURIComponent(id)}${qs({ t: token })}`),

  account: {
    me: () => request<CustomerAccount>('/account/me'),
    register: (data: { name: string; email: string; phone: string; password: string }) =>
      request<CustomerAccount>('/account/register', { method: 'POST', body: JSON.stringify(data) }),
    login: (email: string, password: string) => request<CustomerAccount>('/account/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    logout: () => request<{ ok: true }>('/account/logout', { method: 'POST' }),
    update: (data: Pick<CustomerAccount, 'name' | 'phone' | 'documentId' | 'department' | 'city' | 'address'>) =>
      request<CustomerAccount>('/account/me', { method: 'PUT', body: JSON.stringify(data) }),
    cart: () => request<{ items: SavedCartItem[] }>('/account/cart'),
    saveCart: (items: CartLine[]) => request<{ items: SavedCartItem[] }>('/account/cart', { method: 'PUT', body: JSON.stringify({ items }) }),
    orders: () => request<(PublicOrder & { token: string })[]>('/account/orders'),
  },

  admin: {
    login: (email: string, password: string) => request<AdminUser>('/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    logout: () => request<{ ok: true }>('/admin/logout', { method: 'POST' }),
    me: () => request<AdminUser>('/admin/me'),
    forgot: (email: string) => request<{ ok: true; message: string }>('/admin/forgot', { method: 'POST', body: JSON.stringify({ email }) }),
    checkReset: (token: string) => request<{ email: string }>(`/admin/reset/${encodeURIComponent(token)}`),
    reset: (token: string, password: string) => request<{ ok: true; email: string }>('/admin/reset', { method: 'POST', body: JSON.stringify({ token, password }) }),
    changeMyEmail: (email: string, currentPassword: string) =>
      request<AdminUser>('/admin/me/email', { method: 'PUT', headers: ADMIN, body: JSON.stringify({ email, currentPassword }) }),
    changeMyPassword: (currentPassword: string, newPassword: string) =>
      request<{ ok: true }>('/admin/me/password', { method: 'PUT', headers: ADMIN, body: JSON.stringify({ currentPassword, newPassword }) }),
    users: () => request<AdminUser[]>('/admin/users'),
    createUser: (data: { name: string; email: string; role: AdminRole; password: string }) =>
      request<AdminUser>('/admin/users', { method: 'POST', headers: ADMIN, body: JSON.stringify(data) }),
    updateUser: (id: number, data: { name: string; role: AdminRole; active: boolean }) =>
      request<AdminUser>(`/admin/users/${id}`, { method: 'PUT', headers: ADMIN, body: JSON.stringify(data) }),
    resetUserPassword: (id: number, password: string) =>
      request<{ ok: true }>(`/admin/users/${id}/password`, { method: 'PUT', headers: ADMIN, body: JSON.stringify({ password }) }),
    deleteUser: (id: number) => request<void>(`/admin/users/${id}`, { method: 'DELETE', headers: ADMIN }),
    products: () => request<Product[]>('/admin/products'),
    product: (id: number) => request<Product>(`/admin/products/${id}`),
    saveProduct: (data: ProductForm, id?: number) =>
      request<Product>(id ? `/admin/products/${id}` : '/admin/products', { method: id ? 'PUT' : 'POST', headers: ADMIN, body: JSON.stringify(data) }),
    deleteProduct: (id: number) => request<void>(`/admin/products/${id}`, { method: 'DELETE', headers: ADMIN }),
    upload: (files: File[]) => {
      const fd = new FormData();
      files.forEach((f) => fd.append('files', f));
      return request<{ paths: string[] }>('/admin/uploads', { method: 'POST', headers: ADMIN, body: fd }, 60_000);
    },
    categories: () => request<Subcategory[]>('/admin/categories'),
    createCategory: (type: StoreCategory, name: string) =>
      request<Subcategory>('/admin/categories', { method: 'POST', headers: ADMIN, body: JSON.stringify({ type, name }) }),
    renameCategory: (id: number, name: string) =>
      request<Subcategory>(`/admin/categories/${id}`, { method: 'PUT', headers: ADMIN, body: JSON.stringify({ name }) }),
    deleteCategory: (id: number) => request<void>(`/admin/categories/${id}`, { method: 'DELETE', headers: ADMIN }),
    customers: () => request<CustomerSummary[]>('/admin/customers'),
    customerOrders: (id: number) => request<PublicOrder[]>(`/admin/customers/${id}/orders`),
    orders: () => request<PublicOrder[]>('/admin/orders'),
    settings: () => request<{ trm: number }>('/admin/settings'),
    saveSettings: (trm: number) => request<{ trm: number }>('/admin/settings', { method: 'PUT', headers: ADMIN, body: JSON.stringify({ trm }) }),
  },
};
