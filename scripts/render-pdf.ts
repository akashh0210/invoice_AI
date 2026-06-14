/* Verify the PDF renderer produces a valid PDF with the Noto font embedded
   (so ₹ renders as a real glyph, not tofu). Writes a sample to the temp dir
   for visual confirmation. Run: node --import tsx scripts/render-pdf.ts */
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { createElement, type ReactElement } from "react";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { InvoicePdf } from "@/lib/pdf/InvoicePdf";
import type { Invoice } from "@/lib/invoice/schema";

const sample: Invoice = {
  invoiceNumber: "INV-20260614-SAMPLE",
  issueDate: "2026-06-14",
  dueDate: "2026-06-28",
  currency: "INR",
  business: {
    name: "Ravi Kumar",
    role: "Brand & Visual Design",
    address: "12, 3rd Cross, Indiranagar, Bengaluru 560038",
    email: "ravi@studiokumar.in",
    phone: "+91 98860 12345",
    logoUrl: null,
    monogram: "RK",
    bankName: "",
    bankAcct: "",
    bankIfsc: "",
    upi: "",
  },
  client: {
    name: "Anand Sweets Pvt Ltd",
    email: "accounts@anandsweets.in",
    address: "VV Puram, Bengaluru 560004",
  },
  lineItems: [
    { id: "a", description: "Logo design", detail: "Primary mark + wordmark", quantity: 1, unitPrice: 5000 },
    { id: "b", description: "Banner design", detail: "Social / web banners", quantity: 2, unitPrice: 1500 },
    { id: "c", description: "Design revisions", detail: "Hourly", quantity: 3, unitPrice: 800 },
  ],
  taxLabel: "GST",
  taxRate: 18,
  notes: "Net 14 — payment due within 14 days of issue.",
  clarifyingQuestions: [],
  status: "finalized",
};

async function main() {
  const buf = await renderToBuffer(
    createElement(InvoicePdf, { inv: sample }) as unknown as ReactElement<DocumentProps>,
  );
  const out = path.join(tmpdir(), "invoice-ai-sample.pdf");
  writeFileSync(out, buf);
  console.log("PDF header     :", buf.subarray(0, 5).toString("latin1"));
  console.log("bytes          :", buf.length);
  console.log("Noto embedded  :", buf.includes(Buffer.from("NotoSans")));
  console.log("expected total : ₹12,272 (5000 + 2×1500 + 3×800 + 18% GST)");
  console.log("written        :", out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
