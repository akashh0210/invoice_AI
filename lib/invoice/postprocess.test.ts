import { describe, it, expect } from "vitest";
import { buildInvoice, type BusinessDefaults } from "./postprocess";
import type { AiInvoice } from "./schema";

const biz: BusinessDefaults = {
  name: "Ravi Kumar",
  role: "Brand & Visual Design",
  currency: "INR",
  taxLabel: "GST",
  taxRate: 18,
  paymentTerms: "Net 14",
};

const baseAi: AiInvoice = {
  client: { name: "Anand Sweets", email: null, address: null },
  lineItems: [
    { description: "Logo design", detail: null, quantity: 1, unitPrice: 5000 },
  ],
  invoiceNumber: null,
  currency: null,
  issueDate: null,
  dueDate: null,
  taxRate: null,
  notes: null,
  clarifyingQuestions: ["What's the client's email?"],
};

const NOW = new Date("2026-06-14T10:00:00Z");

describe("buildInvoice", () => {
  it("defaults issue date to today and due date to issue + 7", () => {
    const inv = buildInvoice(baseAi, biz, NOW);
    expect(inv.issueDate).toBe("2026-06-14");
    expect(inv.dueDate).toBe("2026-06-21");
  });

  it("generates an invoice number in INV-YYYYMMDD-shortid form", () => {
    const inv = buildInvoice(baseAi, biz, NOW);
    expect(inv.invoiceNumber).toMatch(/^INV-20260614-[\w-]{6}$/);
  });

  it("injects business identity and falls back to default currency + tax", () => {
    const inv = buildInvoice(baseAi, biz, NOW);
    expect(inv.business.name).toBe("Ravi Kumar");
    expect(inv.business.monogram).toBe("RK");
    expect(inv.currency).toBe("INR");
    expect(inv.taxLabel).toBe("GST");
    expect(inv.taxRate).toBe(18);
    expect(inv.notes).toBe("Net 14");
  });

  it("never invents the client — nulls are preserved and questions kept", () => {
    const inv = buildInvoice(baseAi, biz, NOW);
    expect(inv.client.email).toBeNull();
    expect(inv.client.address).toBeNull();
    expect(inv.clarifyingQuestions).toContain("What's the client's email?");
  });

  it("assigns ids to line items", () => {
    const inv = buildInvoice(baseAi, biz, NOW);
    expect(inv.lineItems[0].id).toBeTruthy();
  });

  it("keeps a stated due date, including a legitimately past (overdue) one", () => {
    const ok = buildInvoice({ ...baseAi, dueDate: "2026-07-01" }, biz, NOW);
    expect(ok.dueDate).toBe("2026-07-01");

    // A past due date (e.g. "due yesterday") must be preserved, not faked into the future.
    const overdue = buildInvoice(
      { ...baseAi, issueDate: "2026-06-14", dueDate: "2026-06-01" },
      biz,
      NOW,
    );
    expect(overdue.dueDate).toBe("2026-06-01");
  });

  it("uses a stated invoice number, else auto-generates one", () => {
    const given = buildInvoice({ ...baseAi, invoiceNumber: "AC-2026-07" }, biz, NOW);
    expect(given.invoiceNumber).toBe("AC-2026-07");

    const auto = buildInvoice({ ...baseAi, invoiceNumber: null }, biz, NOW);
    expect(auto.invoiceNumber).toMatch(/^INV-20260614-[\w-]{6}$/);
  });

  it("lets the text override currency and tax when explicitly stated", () => {
    const inv = buildInvoice({ ...baseAi, currency: "USD", taxRate: 0 }, biz, NOW);
    expect(inv.currency).toBe("USD");
    expect(inv.taxRate).toBe(0);
  });
});
