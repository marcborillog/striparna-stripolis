"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type CartItem = { id: number; slug: string; title: string; author: string; price_cents: number; image_url: string; qty: number; max: number };
type Cart = { items: CartItem[]; add: (i: Omit<CartItem, "qty">) => void; setQty: (id: number, q: number) => void; clear: () => void; count: number };

const Ctx = createContext<Cart | null>(null);
const KEY = "stripolis-cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  useEffect(() => {
    try { setItems(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch {}
  }, []);
  const save = (next: CartItem[]) => {
    setItems(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  };
  const cart: Cart = {
    items,
    count: items.reduce((s, i) => s + i.qty, 0),
    add: p => {
      const found = items.find(i => i.id === p.id);
      if (p.max <= 0) return;
      save(found ? items.map(i => (i.id === p.id ? { ...i, max: p.max, qty: Math.min(i.qty + 1, p.max) } : i)) : [...items, { ...p, qty: 1 }]);
    },
    setQty: (id, q) => save(items.map(i => (i.id === id ? { ...i, qty: Math.min(q, i.max || q) } : i)).filter(i => i.qty > 0)),
    clear: () => save([]),
  };
  return <Ctx.Provider value={cart}>{children}</Ctx.Provider>;
}

export const useCart = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("CartProvider missing");
  return c;
};

export function CartCount() {
  const { count } = useCart();
  return count ? <span className="count">{count}</span> : null;
}

export function AddToCart({ product, label, added }: { product: Omit<CartItem, "qty">; label: string; added: string }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  return (
    <button className="btn pink" onClick={() => { add(product); setDone(true); setTimeout(() => setDone(false), 1600); }}>
      {done ? `✓ ${added}` : label}
    </button>
  );
}
