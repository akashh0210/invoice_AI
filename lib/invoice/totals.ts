/* ============================================================
   totals.ts — money math. The model's arithmetic is NEVER trusted;
   totals are always derived here. Computed in integer paise to
   avoid floating-point drift, returned as major-unit numbers.
   ============================================================ */

export interface Totals {
  subtotal: number;
  tax: number;
  total: number;
}

interface TotalsInput {
  lineItems: { quantity: number; unitPrice: number }[];
  taxRate?: number | null;
}

export function computeTotals(inv: TotalsInput): Totals {
  const subtotalPaise = inv.lineItems.reduce((sum, it) => {
    const q = Number(it.quantity) || 0;
    const p = Number(it.unitPrice) || 0;
    return sum + Math.round(q * p * 100);
  }, 0);
  const rate = Number(inv.taxRate) || 0;
  const taxPaise = Math.round((subtotalPaise * rate) / 100);
  const totalPaise = subtotalPaise + taxPaise;
  return {
    subtotal: subtotalPaise / 100,
    tax: taxPaise / 100,
    total: totalPaise / 100,
  };
}

export function formatMoney(amount: number, currency = "INR"): string {
  const value = Number(amount) || 0;
  const whole = Math.abs(value % 1) < 0.005;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(whole ? 0 : 2)}`;
  }
}
