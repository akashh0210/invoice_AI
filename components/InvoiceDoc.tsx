"use client";
import type { CSSProperties } from "react";
import { computeTotals, formatMoney } from "@/lib/invoice/totals";
import { getByPath } from "@/lib/invoice/diff";
import type { Invoice } from "@/lib/invoice/schema";

/* ============================================================
   InvoiceDoc — the editable invoice document (the hero).
   Ported from design/design.md/app/invoice-template.jsx.
   One Invoice object is the single editing source of truth;
   totals are always derived via computeTotals (never editable).
   ============================================================ */

type FieldValue = string | number | null;
type AnyRecord = Record<string, unknown>;

function structuredCloneSafe<T>(o: T): T {
  return typeof structuredClone === "function"
    ? structuredClone(o)
    : (JSON.parse(JSON.stringify(o)) as T);
}

function EditField({
  value,
  onChange,
  original,
  aiKey,
  aiFields,
  needs,
  placeholder,
  multiline,
  amount,
  min = 1,
  readOnly,
  block,
  className = "",
  style,
  ariaLabel,
}: {
  value: FieldValue;
  onChange?: (v: FieldValue) => void;
  original?: FieldValue;
  aiKey?: string | null;
  aiFields?: Set<string>;
  needs?: boolean;
  placeholder?: string;
  multiline?: boolean;
  amount?: boolean;
  min?: number;
  readOnly?: boolean;
  block?: boolean;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}) {
  const isAI = !!(aiFields && aiKey && aiFields.has(aiKey));
  const isEdited = isAI && String(original ?? "") !== String(value ?? "");

  if (readOnly) {
    const empty = value === "" || value == null;
    return (
      <span className={className} style={style}>
        {empty
          ? placeholder || "—"
          : multiline
            ? String(value)
                .split("\n")
                .map((l, i) => (
                  <span key={i}>
                    {i > 0 && <br />}
                    {l}
                  </span>
                ))
            : value}
      </span>
    );
  }

  const common = {
    "data-ai": isAI ? "1" : undefined,
    "data-edited": isEdited ? "1" : undefined,
    "data-needs": needs ? "1" : undefined,
    "aria-label": ariaLabel || placeholder,
    placeholder,
    value: (value ?? "") as string | number,
    className: `ef ${block ? "ef--block" : ""} ${amount ? "ef-amt" : ""} ${className}`,
    style,
  };

  if (multiline) {
    return (
      <textarea
        {...common}
        rows={String(value || "").split("\n").length || 1}
        onChange={(e) => onChange?.(e.target.value)}
        style={{ ...style, resize: "none", width: "100%", overflow: "hidden" }}
      />
    );
  }
  if (amount) {
    return (
      <input
        {...common}
        type="number"
        min={0}
        inputMode="decimal"
        onChange={(e) =>
          onChange?.(e.target.value === "" ? "" : Number(e.target.value))
        }
        style={{ ...style, width: "100%" }}
      />
    );
  }
  const size = Math.max(min, String(value || placeholder || "").length);
  return (
    <input
      {...common}
      type="text"
      size={size}
      onChange={(e) => onChange?.(e.target.value)}
    />
  );
}

export function InvoiceDoc({
  inv,
  original,
  aiFields,
  feel = "classic",
  aiHint = true,
  readOnly = false,
  onChange,
}: {
  inv: Invoice;
  original?: Invoice;
  aiFields?: Set<string>;
  feel?: "classic" | "swiss" | "minimal";
  aiHint?: boolean;
  readOnly?: boolean;
  onChange?: (updater: (prev: Invoice) => Invoice) => void;
}) {
  const totals = computeTotals(inv);
  const biz = inv.business;

  const set = (key: string, v: FieldValue) => {
    if (!onChange) return;
    onChange((prev) => {
      const next = structuredCloneSafe(prev);
      const p = key.split(".");
      if (p[0] === "li") {
        const it = next.lineItems.find((x) => x.id === p[1]);
        if (it) (it as unknown as AnyRecord)[p[2]] = v;
      } else {
        let cur: AnyRecord = next as unknown as AnyRecord;
        for (let i = 0; i < p.length - 1; i++) cur = cur[p[i]] as AnyRecord;
        cur[p[p.length - 1]] = v;
      }
      return next;
    });
  };

  const F = (key: string, extra: Record<string, unknown> = {}) => ({
    value: getByPath(inv, key) as FieldValue,
    original: original ? (getByPath(original, key) as FieldValue) : undefined,
    aiKey: key,
    aiFields,
    readOnly,
    onChange: (v: FieldValue) => set(key, v),
    ...extra,
  });

  const showPay = !!(biz.bankName || biz.upi);

  return (
    <div
      className="inv"
      data-feel={feel}
      data-aihint={aiHint && !readOnly ? "1" : "0"}
    >
      <div className="inv__sheet">
        {/* header */}
        <div className="inv__head">
          <div className="inv__biz">
            <div className="inv__logo">
              {biz.logoUrl ? <img src={biz.logoUrl} alt="" /> : biz.monogram}
            </div>
            <div>
              <div className="inv__bizname">{biz.name}</div>
              <div className="inv__bizmeta">
                {biz.role}
                {biz.role && <br />}
                {biz.address.split("\n").map((l, i) => (
                  <span key={i}>
                    {l}
                    <br />
                  </span>
                ))}
                {biz.email}
                {biz.email && biz.phone ? " · " : ""}
                {biz.phone}
              </div>
            </div>
          </div>
          <div className="inv__title-wrap">
            <div className="inv__title">INVOICE</div>
            <div className="inv__metatable">
              <div className="r">
                <span className="k">Invoice no.</span>
                <span className="v">
                  <EditField {...F("invoiceNumber")} ariaLabel="Invoice number" />
                </span>
              </div>
              <div className="r">
                <span className="k">Issued</span>
                <span className="v">
                  <EditField {...F("issueDate")} ariaLabel="Issue date" />
                </span>
              </div>
              <div className="r">
                <span className="k">Due</span>
                <span className="v">
                  <EditField {...F("dueDate")} ariaLabel="Due date" />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* parties + amount due */}
        <div className="inv__parties">
          <div className="inv__party" style={{ flex: 1.4 }}>
            <div className="lbl">
              Billed to{" "}
              {!readOnly && !inv.client.name && (
                <span className="needsdot" title="Needs your input" />
              )}
            </div>
            <div className="nm">
              <EditField
                {...F("client.name")}
                placeholder="Client name"
                needs
                ariaLabel="Client name"
              />
            </div>
            <div className="dt">
              <EditField
                {...F("client.address")}
                placeholder="Address (optional)"
                multiline
                block
                needs
                ariaLabel="Client address"
              />
              <br />
              <EditField
                {...F("client.email")}
                placeholder="Client email"
                needs
                ariaLabel="Client email"
              />
            </div>
          </div>
          <div
            className="inv__party"
            style={{ textAlign: "right", flex: 1 }}
          >
            <div className="lbl">Amount due</div>
            <div
              style={{
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: "-.01em",
                color: "var(--inv-accent)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formatMoney(totals.total, inv.currency)}
            </div>
            <div className="dt" style={{ marginTop: 4 }}>
              by {inv.dueDate || "—"}
            </div>
          </div>
        </div>

        {/* line items */}
        <table className="inv__table">
          <thead>
            <tr>
              <th>Description</th>
              <th className="inv__col-qty">Qty</th>
              <th className="inv__col-rate">Rate</th>
              <th className="inv__col-amt">Amount</th>
            </tr>
          </thead>
          <tbody>
            {inv.lineItems.map((it) => {
              const line =
                (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0);
              return (
                <tr key={it.id}>
                  <td className="desc">
                    <EditField
                      {...F(`li.${it.id}.description`)}
                      placeholder="Item"
                      ariaLabel="Item description"
                    />
                    <small>
                      <EditField
                        {...F(`li.${it.id}.detail`)}
                        aiKey={null}
                        placeholder="Detail (optional)"
                        ariaLabel="Item detail"
                      />
                    </small>
                  </td>
                  <td>
                    <EditField
                      {...F(`li.${it.id}.quantity`)}
                      amount
                      ariaLabel="Quantity"
                    />
                  </td>
                  <td>
                    <EditField
                      {...F(`li.${it.id}.unitPrice`)}
                      amount
                      ariaLabel="Unit price"
                    />
                  </td>
                  <td style={{ fontWeight: 600 }}>
                    {formatMoney(line, inv.currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* totals + terms */}
        <div className="inv__foot">
          <div className="inv__terms">
            <div className="lbl">Payment terms</div>
            <div className="body">
              <EditField
                {...F("notes")}
                multiline
                block
                placeholder="Notes / terms"
                ariaLabel="Notes"
              />
            </div>
            {showPay && (
              <div className="inv__pay">
                {biz.bankName && (
                  <>
                    <b>Pay to</b> {biz.bankName}
                    <br />
                  </>
                )}
                {biz.bankAcct && (
                  <>
                    A/C <b>{biz.bankAcct}</b>
                    {biz.bankIfsc ? (
                      <>
                        {" "}
                        · IFSC <b>{biz.bankIfsc}</b>
                      </>
                    ) : null}
                    <br />
                  </>
                )}
                {biz.upi && (
                  <>
                    UPI <b>{biz.upi}</b>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="inv__totals">
            <div className="r">
              <span className="k">Subtotal</span>
              <span className="v">
                {formatMoney(totals.subtotal, inv.currency)}
              </span>
            </div>
            <div className="r tax">
              <span className="k">
                {inv.taxLabel}{" "}
                <small>
                  (
                  {readOnly ? (
                    `${inv.taxRate}%`
                  ) : (
                    <>
                      <EditField
                        {...F("taxRate")}
                        amount
                        min={1}
                        ariaLabel="Tax rate"
                      />
                      %
                    </>
                  )}
                  )
                </small>
              </span>
              <span className="v">{formatMoney(totals.tax, inv.currency)}</span>
            </div>
            <div className="grand">
              <span className="k">Total</span>
              <span className="v">
                {formatMoney(totals.total, inv.currency)}
              </span>
            </div>
          </div>
        </div>

        {/* footer */}
        <div className="inv__thanks">
          <div className="msg">
            Made with <b>Invoice AI</b>
          </div>
          <div className="sig">{biz.name}</div>
        </div>
      </div>
    </div>
  );
}
