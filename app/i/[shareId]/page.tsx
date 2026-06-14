import { notFound } from "next/navigation";
import { adminDb } from "@/lib/firebase/admin";
import { invoiceSchema } from "@/lib/invoice/schema";
import { InvoiceDoc } from "@/components/InvoiceDoc";
import { Icon } from "@/components/Icon";

/* Public, no-auth, view-only invoice page. Reads the minimized publicInvoices
   projection (client-safe fields only) by its unguessable shareId. */

export const dynamic = "force-dynamic";

export default async function PublicInvoicePage({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  const snap = await adminDb().collection("publicInvoices").doc(shareId).get();
  if (!snap.exists) notFound();
  const invoice = invoiceSchema.parse(snap.data());

  return (
    <div className="screen">
      <div className="topbar">
        <div className="topbar__left">
          <span className="brand">
            <span className="brand__mark">
              <Icon
                name="sparkle2"
                strokeWidth={0}
                style={{ fill: "currentColor" }}
              />
            </span>
            <span className="brand__name">
              Invoice<b>AI</b>
            </span>
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span className="tag tag--muted">
            <Icon name="lock" style={{ width: 11, height: 11 }} /> View-only
          </span>
          <a
            className="btn btn--primary btn--sm"
            href={`/api/invoices/${shareId}/pdf`}
          >
            <Icon name="download" /> PDF
          </a>
        </div>
      </div>

      <div
        style={{
          padding: "22px 16px 48px",
          background: "var(--surface-2)",
          flex: 1,
        }}
      >
        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <div
            className="card"
            style={{
              overflow: "auto",
              boxShadow: "var(--shadow-lg)",
              border: "1px solid var(--line-2)",
            }}
          >
            <InvoiceDoc inv={invoice} readOnly aiHint={false} />
          </div>
          <p
            className="field__hint"
            style={{ textAlign: "center", marginTop: 14 }}
          >
            Made with Invoice AI
          </p>
        </div>
      </div>
    </div>
  );
}
