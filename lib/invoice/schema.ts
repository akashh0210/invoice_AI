import { z } from "zod";

/* ============================================================
   schema.ts — the single source of truth for the Invoice type.
   Two schemas:
   - aiInvoiceSchema: exactly what the AI model is asked to return.
     Server-controlled fields (invoice number, business identity,
     money totals) are deliberately absent — we generate/recompute them.
   - invoiceSchema: the canonical, full invoice used by the UI,
     Firestore, and the PDF. Shape matches the design prototype.
   ============================================================ */

/* ---------- AI output (model-facing) ---------- */

export const aiLineItemSchema = z.object({
  description: z.string().describe("Short description of the work or item."),
  detail: z
    .string()
    .nullable()
    .describe("Optional second line / extra detail. null if none."),
  quantity: z.coerce
    .number()
    .describe("Quantity. Use 1 if not stated."),
  unitPrice: z.coerce
    .number()
    .describe("Price per unit in major currency units (e.g. rupees), numbers only."),
});

export const aiClientSchema = z.object({
  name: z
    .string()
    .nullable()
    .describe("Client / payer name. null if not stated — never invent it."),
  email: z
    .string()
    .nullable()
    .describe("Client email. null if not stated — never invent it."),
  address: z
    .string()
    .nullable()
    .describe("Client address. null if not stated — never invent it."),
});

export const aiInvoiceSchema = z.object({
  client: aiClientSchema,
  lineItems: z
    .array(aiLineItemSchema)
    .describe("One entry per billable item. Empty array if the input is not billable work."),
  invoiceNumber: z
    .string()
    .nullable()
    .describe("Invoice number ONLY if the text explicitly states one (e.g. 'invoice number AC-2026-07'), else null to auto-generate."),
  currency: z
    .string()
    .nullable()
    .describe("ISO currency code only if the text clearly states one, else null to use the business default."),
  issueDate: z
    .string()
    .nullable()
    .describe("Issue date as ISO YYYY-MM-DD if explicitly stated, else null (defaults to today)."),
  dueDate: z
    .string()
    .nullable()
    .describe(
      'Due date as ISO YYYY-MM-DD. Resolve relative expressions ("due in 14 days", "next Friday", "by month end") against the provided today. null if none implied.',
    ),
  taxRate: z
    .number()
    .nullable()
    .describe("Tax percent only if the text clearly states one (e.g. 18 for 18% GST), else null to use the business default."),
  notes: z
    .string()
    .nullable()
    .describe("Payment terms / notes if stated, else null."),
  clarifyingQuestions: z
    .array(z.string())
    .describe(
      'One short, specific question per field you could not infer and refused to invent (e.g. "What is the client\'s email?"). Empty array if none.',
    ),
});
export type AiInvoice = z.infer<typeof aiInvoiceSchema>;

/* ---------- canonical full invoice (app-facing) ---------- */

export const lineItemSchema = z.object({
  id: z.string(),
  description: z.string(),
  detail: z.string().nullable().default(null),
  quantity: z.number(),
  unitPrice: z.number(),
});
export type LineItem = z.infer<typeof lineItemSchema>;

export const businessSchema = z.object({
  name: z.string(),
  role: z.string().default(""),
  address: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  logoUrl: z.string().nullable().default(null),
  monogram: z.string().default(""),
  bankName: z.string().default(""),
  bankAcct: z.string().default(""),
  bankIfsc: z.string().default(""),
  upi: z.string().default(""),
});
export type Business = z.infer<typeof businessSchema>;

export const clientSchema = z.object({
  name: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
  address: z.string().nullable().default(null),
});
export type Client = z.infer<typeof clientSchema>;

export const invoiceSchema = z.object({
  invoiceNumber: z.string(),
  issueDate: z.string(), // ISO YYYY-MM-DD
  dueDate: z.string(), // ISO YYYY-MM-DD
  currency: z.string().default("INR"),
  business: businessSchema,
  client: clientSchema,
  lineItems: z.array(lineItemSchema),
  taxLabel: z.string().default("GST"),
  taxRate: z.number().default(0),
  notes: z.string().nullable().default(null),
  clarifyingQuestions: z.array(z.string()).default([]),
  status: z.enum(["draft", "finalized"]).default("draft"),
});
export type Invoice = z.infer<typeof invoiceSchema>;
