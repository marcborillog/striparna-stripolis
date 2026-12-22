export type Lang = "sl" | "en";

export type Product = {
  id: number;
  slug: string;
  author: string;
  title: string;
  price_cents: number;
  lang: string;
  kind: string;
  badge: string;
  description_sl: string;
  description_en: string;
  image_url: string;
  stock: number;
  min_stock: number;
  poured?: boolean;
  supplier_id: number | null;
  online: boolean;
  featured: boolean;
  on_order: number;
  cost_cents: number | null;
  isbn: string;
  pages?: number | null;
  publisher?: string;
  house?: boolean;
  /** Too heavy to post: can be bought online but only picked up in the shop. */
  pickup_only?: boolean;
  weight_g?: number | null;
  weight_src?: string;
  format?: string;
  volume?: number | null;
  updated_at?: string;
  price_tbc: boolean;
  hero_rank: number | null;
};

export type Hours = { dow: number; is_open: boolean; opens: string; closes: string; staff: string; break_from?: string; break_to?: string };
export type Supplier = { id: number; name: string; email: string; phone: string; notes: string; lead_days: number; discount_pct: number };
export type Order = {
  id: number; created_at: Date; name: string; email: string; phone: string; lang: string;
  shipping: string; address: string; note: string; payment: string; status: string; total_cents: number;
};
