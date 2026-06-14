import { createElement, type ReactElement } from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { invoiceSchema } from "@/lib/invoice/schema";
import { InvoicePdf } from "@/lib/pdf/InvoicePdf";

/* GET /api/invoices/[id]/pdf — renders the public invoice projection to a PDF.
   Node runtime (react-pdf needs Node APIs; not Edge/Turbopack). */

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const snap = await adminDb().collection("publicInvoices").doc(id).get();
  if (!snap.exists) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const inv = invoiceSchema.parse(snap.data());
  const buffer = await renderToBuffer(
    createElement(InvoicePdf, { inv }) as unknown as ReactElement<DocumentProps>,
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${inv.invoiceNumber}.pdf"`,
      "Cache-Control": "private, max-age=0, must-revalidate",
    },
  });
}
