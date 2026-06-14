"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { InvoiceDoc } from "@/components/InvoiceDoc";
import { Icon } from "@/components/Icon";
import { aiFilledPaths, computeEditStats } from "@/lib/invoice/diff";
import type { Invoice } from "@/lib/invoice/schema";

export function InvoiceEditor({
  id,
  invoice,
  original,
}: {
  id: string;
  invoice: Invoice;
  original: Invoice;
}) {
  const [inv, setInv] = useState<Invoice>(invoice);
  const [aiHint, setAiHint] = useState(true);
  const [finalizing, setFinalizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ filled: number; edited: number } | null>(
    null,
  );

  const aiFields = useMemo(() => aiFilledPaths(original), [original]);
  const stats = useMemo(
    () => computeEditStats(inv, original, aiFields),
    [inv, original, aiFields],
  );

  const finalize = async () => {
    setFinalizing(true);
    setError(null);
    try {
      const res = await fetch(`/api/invoice/${id}/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoice: inv }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Couldn't finalize the invoice.");
        setFinalizing(false);
        return;
      }
      setDone(data.editStats);
    } catch {
      setError("Something went wrong. Please try again.");
      setFinalizing(false);
    }
  };

  if (done) {
    const ratio = done.filled
      ? Math.round((done.edited / done.filled) * 100)
      : 0;
    return (
      <div className="screen">
        <div
          style={{
            padding: "48px 24px",
            maxWidth: 520,
            margin: "0 auto",
            width: "100%",
            textAlign: "center",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "var(--positive-soft)",
              color: "var(--positive)",
              display: "grid",
              placeItems: "center",
              margin: "0 auto 14px",
            }}
          >
            <Icon
              name="check"
              strokeWidth={2.4}
              style={{ width: 28, height: 28 }}
            />
          </div>
          <h2 style={{ fontSize: 26, margin: "0 0 6px", letterSpacing: "-0.02em" }}>
            Invoice finalized
          </h2>
          <p style={{ color: "var(--ink-2)", margin: "0 0 20px", fontSize: 15 }}>
            {inv.invoiceNumber}
          </p>
          <div
            className="card"
            style={{ padding: 18, marginBottom: 22, textAlign: "left" }}
          >
            <div className="eyebrow" style={{ marginBottom: 8 }}>
              Voice-to-final edit ratio
            </div>
            <div style={{ fontSize: 15, color: "var(--ink-2)" }}>
              You changed <b style={{ color: "var(--ink)" }}>{done.edited}</b> of{" "}
              <b style={{ color: "var(--ink)" }}>{done.filled}</b> AI-filled
              fields ({ratio}%). Lower is better — it means the parse nailed it.
            </div>
          </div>
          <Link className="btn btn--primary btn--lg" href="/">
            <Icon name="plus" /> New invoice
          </Link>
          <p className="field__hint" style={{ marginTop: 16 }}>
            Sharing link &amp; PDF download are coming in the next update.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="topbar">
        <div className="topbar__left">
          <Link className="iconbtn" href="/" aria-label="Back to composer">
            <Icon name="arrowLeft" />
          </Link>
          <span className="topbar__title">Review &amp; edit</span>
          <span
            className="tag tag--ai"
            title="Of the fields the AI filled, how many you changed"
          >
            <Icon name="sparkle" style={{ width: 12, height: 12 }} />{" "}
            {stats.edited}/{stats.filled} edited
          </span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            className={"chip" + (aiHint ? " chip--accent" : "")}
            onClick={() => setAiHint((v) => !v)}
          >
            <Icon name="sparkle" />{" "}
            {aiHint ? "Highlighting AI fields" : "Show AI fields"}
          </button>
          <button
            className="btn btn--primary"
            onClick={finalize}
            disabled={finalizing}
          >
            {finalizing ? "Saving…" : "Looks good"} <Icon name="arrowRight" />
          </button>
        </div>
      </div>

      <div
        style={{
          padding: "22px 16px 40px",
          background: "var(--surface-2)",
          flex: 1,
        }}
      >
        {inv.clarifyingQuestions.length > 0 && (
          <div style={{ maxWidth: 720, margin: "0 auto 16px" }}>
            <div className="qbox">
              <div className="qbox__head">
                <Icon name="sparkle" style={{ width: 15, height: 15 }} /> A
                couple of things I didn&rsquo;t want to guess
              </div>
              {inv.clarifyingQuestions.map((q, i) => (
                <div
                  key={i}
                  style={{
                    fontSize: 13,
                    color: "var(--accent-2)",
                    display: "flex",
                    gap: 8,
                  }}
                >
                  <span className="needsdot" style={{ marginTop: 6 }} /> {q}
                </div>
              ))}
              <div
                className="field__hint"
                style={{ color: "var(--accent-2)", opacity: 0.8 }}
              >
                Tap the highlighted fields to fill them — I never invent client
                details.
              </div>
            </div>
          </div>
        )}

        {error && (
          <div style={{ maxWidth: 720, margin: "0 auto 16px" }}>
            <div className="qbox">
              <div className="qbox__head">{error}</div>
            </div>
          </div>
        )}

        <div style={{ maxWidth: 760, margin: "0 auto" }}>
          <div
            className="card"
            style={{
              overflow: "auto",
              boxShadow: "var(--shadow-lg)",
              border: "1px solid var(--line-2)",
            }}
          >
            <InvoiceDoc
              inv={inv}
              original={original}
              aiFields={aiFields}
              aiHint={aiHint}
              onChange={setInv}
            />
          </div>
          <p
            className="field__hint"
            style={{ textAlign: "center", marginTop: 14 }}
          >
            One template, sized for A4 — exactly how it prints and shares.
          </p>
        </div>
      </div>
    </div>
  );
}
