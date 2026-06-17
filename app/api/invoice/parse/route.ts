import { NextResponse, type NextRequest } from "next/server";
import { nanoid } from "nanoid";
import { FieldValue } from "firebase-admin/firestore";
import { getCurrentUser } from "@/lib/auth/session";
import { adminDb } from "@/lib/firebase/admin";
import { extractInvoice } from "@/lib/ai/extractInvoice";
import { buildInvoice, type BusinessDefaults } from "@/lib/invoice/postprocess";
import { checkRateLimit } from "@/lib/rateLimit";

/* POST /api/invoice/parse
   Auth → load business defaults → AI extraction → server-side assembly
   (invoice number, dates, totals) → persist draft + snapshot the AI draft
   for the edit-ratio metric. Returns the validated invoice. */

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const text: unknown = body?.text;
  if (typeof text !== "string" || !text.trim()) {
    return NextResponse.json(
      { error: "Describe the work you want to invoice." },
      { status: 400 },
    );
  }
  if (text.length > 4000) {
    return NextResponse.json(
      { error: "That description is too long — keep it under 4000 characters." },
      { status: 400 },
    );
  }

  // Per-user rate limit — protects the shared Gemini free-tier quota (availability), not just cost.
  const rl = await checkRateLimit(user.uid);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `You're going a bit fast — try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  // Business defaults (snapshot onto the invoice).
  const snap = await adminDb().collection("users").doc(user.uid).get();
  const d = snap.data() ?? {};
  const biz: BusinessDefaults = {
    name: d.businessName ?? d.name ?? "",
    role: d.role,
    address: d.address,
    email: d.email ?? user.email,
    phone: d.phone,
    logoUrl: d.logoUrl ?? null,
    bankName: d.bankName,
    bankAcct: d.bankAcct,
    bankIfsc: d.bankIfsc,
    upi: d.upi,
    currency: d.defaultCurrency ?? "INR",
    paymentTerms: d.paymentTerms,
    taxLabel: d.taxLabel ?? "GST",
    taxRate: typeof d.taxRate === "number" ? d.taxRate : 0,
  };

  const now = new Date();
  const ctx = {
    today: now.toISOString().slice(0, 10),
    currency: biz.currency ?? "INR",
    taxLabel: biz.taxLabel ?? "GST",
    taxRate: biz.taxRate ?? 0,
  };

  try {
    const ai = await extractInvoice(text, ctx);
    const invoice = buildInvoice(ai, biz, now);

    const shareId = nanoid();
    await adminDb()
      .collection("invoices")
      .doc(shareId)
      .set({
        ...invoice,
        ownerUid: user.uid,
        shareId,
        aiDraft: invoice, // snapshot for the voice-to-final edit-ratio metric
        sourceText: text,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

    return NextResponse.json({ id: shareId, invoice });
  } catch (err) {
    console.error("invoice parse failed:", err);
    return NextResponse.json(
      {
        error: "I couldn't read that into an invoice.",
        clarifyingQuestions: [
          "What work are you billing for, and what's the amount for each item?",
        ],
      },
      { status: 422 },
    );
  }
}
