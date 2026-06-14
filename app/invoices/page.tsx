import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { adminDb } from "@/lib/firebase/admin";
import { computeTotals, formatMoney } from "@/lib/invoice/totals";
import { Icon } from "@/components/Icon";

/* The signed-in user's own invoices. Owner-scoped at the query level
   (where ownerUid == uid); sorted in memory to avoid a composite index. */

export const dynamic = "force-dynamic";

function fmtDate(ms: number): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default async function InvoicesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const snap = await adminDb()
    .collection("invoices")
    .where("ownerUid", "==", user.uid)
    .get();

  const rows = snap.docs
    .map((d) => {
      const data = d.data();
      const total = computeTotals({
        lineItems: data.lineItems ?? [],
        taxRate: data.taxRate ?? 0,
      }).total;
      return {
        id: d.id,
        shareId: (data.shareId as string) ?? d.id,
        number: (data.invoiceNumber as string) ?? d.id,
        client: (data.client?.name as string) ?? "—",
        currency: (data.currency as string) ?? "INR",
        status: (data.status as string) ?? "draft",
        total,
        createdMs: data.createdAt?.toMillis?.() ?? 0,
      };
    })
    .sort((a, b) => b.createdMs - a.createdMs);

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
        <Link className="btn btn--primary btn--sm" href="/">
          <Icon name="plus" /> New invoice
        </Link>
      </div>

      <div
        style={{
          padding: "26px 20px 40px",
          maxWidth: 760,
          margin: "0 auto",
          width: "100%",
        }}
      >
        <h2 style={{ fontSize: 24, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
          Your invoices
        </h2>
        <p style={{ color: "var(--ink-2)", margin: "0 0 18px", fontSize: 14.5 }}>
          {rows.length} {rows.length === 1 ? "invoice" : "invoices"} · tap to
          view or re-share.
        </p>

        {rows.length === 0 ? (
          <div
            className="card"
            style={{ padding: 40, textAlign: "center", color: "var(--ink-3)" }}
          >
            <Icon
              name="receipt"
              style={{ width: 32, height: 32, margin: "0 auto 12px" }}
              strokeWidth={1.4}
            />
            <div style={{ fontSize: 14.5 }}>
              No invoices yet. Describe your first one to get started.
            </div>
            <Link
              className="btn btn--primary"
              href="/"
              style={{ marginTop: 16 }}
            >
              <Icon name="plus" /> New invoice
            </Link>
          </div>
        ) : (
          <div className="card" style={{ overflow: "hidden" }}>
            {rows.map((h) => {
              const finalized = h.status === "finalized";
              const href = finalized
                ? `/i/${h.shareId}`
                : `/invoices/${h.id}/edit`;
              return (
                <Link
                  className="row"
                  key={h.id}
                  href={href}
                  style={{ textDecoration: "none", color: "inherit" }}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      background: "var(--surface-3)",
                      color: "var(--ink-2)",
                      display: "grid",
                      placeItems: "center",
                      flex: "none",
                    }}
                  >
                    <Icon name="receipt" style={{ width: 18, height: 18 }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {h.client}
                    </div>
                    <div className="row__num">
                      {h.number} · {fmtDate(h.createdMs)}
                    </div>
                  </div>
                  <span
                    className={
                      "tag " + (finalized ? "tag--positive" : "tag--muted")
                    }
                    style={{ textTransform: "capitalize" }}
                  >
                    {h.status}
                  </span>
                  <div className="row__amt">
                    {formatMoney(h.total, h.currency)}
                  </div>
                  <Icon
                    name="chevronRight"
                    style={{ width: 18, height: 18, color: "var(--ink-3)" }}
                  />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
