import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { adminDb } from "@/lib/firebase/admin";
import { invoiceSchema } from "@/lib/invoice/schema";
import { InvoiceEditor } from "@/components/InvoiceEditor";

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const snap = await adminDb().collection("invoices").doc(id).get();
  if (!snap.exists) notFound();

  const data = snap.data()!;
  if (data.ownerUid !== user.uid) notFound();

  // invoiceSchema strips the doc-level extras (ownerUid, shareId, aiDraft, timestamps).
  const invoice = invoiceSchema.parse(data);
  const original = invoiceSchema.parse(data.aiDraft ?? data);

  return <InvoiceEditor id={id} invoice={invoice} original={original} />;
}
