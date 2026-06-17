import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getCurrentUser } from "@/lib/auth/session";
import { adminDb } from "@/lib/firebase/admin";
import { invoiceSchema } from "@/lib/invoice/schema";
import { aiFilledPaths, computeEditStats } from "@/lib/invoice/diff";
import { computeTotals } from "@/lib/invoice/totals";

/* POST /api/invoice/[id]/finalize
   Validates the edited invoice, recomputes money server-side, diffs it against
   the stored AI draft to record the voice-to-final edit ratio, and marks the
   invoice finalized. Only changed field PATHS are stored, never the values. */

export async function POST(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await ctx.params;

  const body = await request.json().catch(() => null);
  const parsed = invoiceSchema.safeParse(body?.invoice);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invoice" }, { status: 400 });
  }
  const finalInvoice = parsed.data;

  const ref = adminDb().collection("invoices").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const data = snap.data()!;
  if (data.ownerUid !== user.uid) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const originalParsed = invoiceSchema.safeParse(data.aiDraft ?? data);
  if (!originalParsed.success) {
    return NextResponse.json(
      { error: "Stored invoice draft is invalid; please re-create the invoice." },
      { status: 422 },
    );
  }
  const original = originalParsed.data;
  const aiFields = aiFilledPaths(original);
  const stats = computeEditStats(finalInvoice, original, aiFields);
  const totals = computeTotals(finalInvoice); // never trust client arithmetic

  await ref.update({
    ...finalInvoice,
    status: "finalized",
    totals,
    editStats: {
      filled: stats.filled,
      edited: stats.edited,
      changedPaths: stats.changedPaths,
    },
    finalizedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Public, view-only projection backing /i/[shareId]: the invoice itself only —
  // no ownerUid, aiDraft, sourceText, or editStats. Owner data is minimized.
  // Also drop non-display internal fields (clarifyingQuestions) from the public doc.
  const publicInvoice: Record<string, unknown> = { ...finalInvoice };
  delete publicInvoice.clarifyingQuestions;
  await adminDb()
    .collection("publicInvoices")
    .doc(id)
    .set({
      ...publicInvoice,
      status: "finalized",
      shareId: id,
      updatedAt: FieldValue.serverTimestamp(),
    });

  return NextResponse.json({
    ok: true,
    editStats: { filled: stats.filled, edited: stats.edited },
  });
}
