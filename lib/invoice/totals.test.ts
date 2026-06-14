import { describe, it, expect } from "vitest";
import { computeTotals, formatMoney } from "./totals";

describe("computeTotals", () => {
  it("sums line items and applies tax (prototype example)", () => {
    // "Logo design 5000, two banners at 1500 each, 3 hrs revisions at 800/hr, plus 18% GST"
    const t = computeTotals({
      lineItems: [
        { quantity: 1, unitPrice: 5000 },
        { quantity: 2, unitPrice: 1500 },
        { quantity: 3, unitPrice: 800 },
      ],
      taxRate: 18,
    });
    expect(t.subtotal).toBe(10400);
    expect(t.tax).toBe(1872);
    expect(t.total).toBe(12272);
  });

  it("handles no tax", () => {
    const t = computeTotals({ lineItems: [{ quantity: 1, unitPrice: 999 }] });
    expect(t).toEqual({ subtotal: 999, tax: 0, total: 999 });
  });

  it("avoids float drift with fractional quantities", () => {
    // 2.5 hrs * 800.10 = 2000.25
    const t = computeTotals({
      lineItems: [{ quantity: 2.5, unitPrice: 800.1 }],
      taxRate: 0,
    });
    expect(t.subtotal).toBe(2000.25);
  });

  it("treats bad input as zero", () => {
    const t = computeTotals({
      // @ts-expect-error intentionally bad
      lineItems: [{ quantity: "x", unitPrice: null }],
      taxRate: "y" as unknown as number,
    });
    expect(t.total).toBe(0);
  });
});

describe("formatMoney", () => {
  it("formats INR with the Indian grouping, no decimals when whole", () => {
    expect(formatMoney(1234567, "INR")).toBe("₹12,34,567");
  });

  it("keeps paise when the amount is fractional", () => {
    expect(formatMoney(2000.25)).toBe("₹2,000.25");
  });

  it("defaults to INR", () => {
    expect(formatMoney(5000)).toBe("₹5,000");
  });
});
