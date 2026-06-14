import { nanoid } from "nanoid";
import {
  invoiceSchema,
  type AiInvoice,
  type Invoice,
} from "./schema";

/* ============================================================
   postprocess.ts — server-side assembly of the final invoice.
   Takes the model's extraction + the user's business defaults and:
   - generates the invoice number (INV-YYYYMMDD-shortid)
   - resolves / guards dates (default due = issue + 7; reject due<issue)
   - injects business identity + default currency/tax
   - assigns line-item ids
   Money totals are computed at render time via computeTotals().
   ============================================================ */

export interface BusinessDefaults {
  name: string;
  role?: string;
  address?: string;
  email?: string;
  phone?: string;
  logoUrl?: string | null;
  monogram?: string;
  bankName?: string;
  bankAcct?: string;
  bankIfsc?: string;
  upi?: string;
  currency?: string;
  paymentTerms?: string;
  taxLabel?: string;
  taxRate?: number;
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return isoDate(d);
}

function validIso(s: string | null | undefined): string | null {
  if (!s) return null;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : null;
}

function monogramFrom(name: string): string {
  return (
    name
      .split(/\s+/)
      .map((w) => w[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "IN"
  );
}

export function buildInvoice(
  ai: AiInvoice,
  biz: BusinessDefaults,
  now: Date = new Date(),
): Invoice {
  const today = isoDate(now);
  const issueDate = validIso(ai.issueDate) ?? today;
  // Preserve a due date the model resolved — even if it's in the past
  // (overdue / backdated invoices are legitimate). Only default when absent.
  const dueDate = validIso(ai.dueDate) ?? addDays(issueDate, 7);

  const invoiceNumber = ai.invoiceNumber?.trim()
    ? ai.invoiceNumber.trim()
    : `INV-${today.replace(/-/g, "")}-${nanoid(6)}`;

  return invoiceSchema.parse({
    invoiceNumber,
    issueDate,
    dueDate,
    currency: ai.currency ?? biz.currency ?? "INR",
    business: {
      name: biz.name,
      role: biz.role ?? "",
      address: biz.address ?? "",
      email: biz.email ?? "",
      phone: biz.phone ?? "",
      logoUrl: biz.logoUrl ?? null,
      monogram: biz.monogram || monogramFrom(biz.name),
      bankName: biz.bankName ?? "",
      bankAcct: biz.bankAcct ?? "",
      bankIfsc: biz.bankIfsc ?? "",
      upi: biz.upi ?? "",
    },
    client: {
      name: ai.client.name ?? null,
      email: ai.client.email ?? null,
      address: ai.client.address ?? null,
    },
    lineItems: ai.lineItems.map((li) => ({
      id: nanoid(8),
      description: li.description,
      detail: li.detail ?? null,
      quantity: Number(li.quantity) || 1,
      unitPrice: Number(li.unitPrice) || 0,
    })),
    taxLabel: biz.taxLabel ?? "GST",
    taxRate: ai.taxRate ?? biz.taxRate ?? 0,
    notes: ai.notes ?? biz.paymentTerms ?? null,
    clarifyingQuestions: ai.clarifyingQuestions ?? [],
    status: "draft",
  });
}
