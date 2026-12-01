import type { CartLine, PublicProduct } from '@bryball/core';
import { round2 } from '@bryball/core';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const KEY = 'bryball.cart.v1';

/** Línea de la bolsa con datos para mostrar. El servidor vuelve a calcular precio y stock al pagar. */
export interface CartItem extends CartLine {
  slug: string;
  name: string;
  brand: string;
  priceUSD: number;
  image: string | null;
  maxStock: number;
}

interface CartState {
  items: CartItem[];
  count: number;
  subtotal: number;
  drawerOpen: boolean;
  add: (p: PublicProduct, size: string, qty?: number) => void;
  setQty: (productId: number, size: string, qty: number) => void;
  remove: (productId: number, size: string) => void;
  clear: () => void;
  openDrawer: () => void;
  closeDrawer: () => void;
}

const Ctx = createContext<CartState | null>(null);

function load(): CartItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as CartItem[]) : [];
    return Array.isArray(parsed) ? parsed.filter((i) => i && typeof i.productId === 'number' && i.qty > 0) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(load);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      /* sin almacenamiento: la bolsa vive en memoria */
    }
  }, [items]);

  const add = useCallback((p: PublicProduct, size: string, qty = 1) => {
    const max = p.sizes.find((s) => s.label === size)?.stock ?? 0;
    if (max <= 0) return;
    setItems((prev) => {
      const hit = prev.find((i) => i.productId === p.id && i.size === size);
      if (hit) return prev.map((i) => (i === hit ? { ...i, qty: Math.min(max, i.qty + qty), maxStock: max, priceUSD: p.priceUSD } : i));
      return [...prev, { productId: p.id, size, qty: Math.min(max, qty), slug: p.slug, name: p.name, brand: p.brand, priceUSD: p.priceUSD, image: p.images[0] ?? null, maxStock: max }];
    });
    setDrawerOpen(true);
  }, []);

  const setQty = useCallback((productId: number, size: string, qty: number) => {
    setItems((prev) =>
      prev.flatMap((i) => (i.productId === productId && i.size === size ? (qty <= 0 ? [] : [{ ...i, qty: Math.min(qty, i.maxStock || qty) }]) : [i])),
    );
  }, []);

  const remove = useCallback((productId: number, size: string) => setItems((prev) => prev.filter((i) => !(i.productId === productId && i.size === size))), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo<CartState>(
    () => ({
      items,
      count: items.reduce((s, i) => s + i.qty, 0),
      subtotal: round2(items.reduce((s, i) => s + i.qty * i.priceUSD, 0)),
      drawerOpen,
      add,
      setQty,
      remove,
      clear,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
    }),
    [items, drawerOpen, add, setQty, remove, clear],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart(): CartState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCart debe usarse dentro de CartProvider');
  return v;
}
