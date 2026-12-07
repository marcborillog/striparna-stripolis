/** Estimates for the accounts page: prices include VAT, supplier discounts are off the net price. */
export const DEFAULT_VAT = 5; // Slovenia, books

export const net = (price: number, vat: number) => price / (1 + vat / 100);

/** What one copy costs us: the cost set on the title, or net price minus the supplier's discount. */
export const unitCost = (price: number, cost: number | null, discountPct: number | null, vat: number) =>
  cost ?? Math.round(net(price, vat) * (1 - (discountPct ?? 30) / 100));
