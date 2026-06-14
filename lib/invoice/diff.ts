import type { Invoice } from "./schema";

/* ============================================================
   diff.ts — edit-ratio (North Star) helpers, shared by the editor
   UI and the finalize route. Resolves "li.<id>.<field>" / "a.b.c"
   paths and diffs the AI draft against the final invoice.
   ============================================================ */

type AnyRecord = Record<string, unknown>;

export function getByPath(inv: Invoice, key: string): unknown {
  const p = key.split(".");
  if (p[0] === "li") {
    const it = inv.lineItems.find((x) => x.id === p[1]);
    return it ? (it as unknown as AnyRecord)[p[2]] : undefined;
  }
  let cur: unknown = inv;
  for (const seg of p) {
    cur = cur == null ? cur : (cur as AnyRecord)[seg];
  }
  return cur;
}

/** All editable leaf paths we track for the metric. */
export function trackedPaths(inv: Invoice): string[] {
  const base = [
    "invoiceNumber",
    "issueDate",
    "dueDate",
    "currency",
    "client.name",
    "client.email",
    "client.address",
    "taxRate",
    "notes",
  ];
  const items = inv.lineItems.flatMap((it) => [
    `li.${it.id}.description`,
    `li.${it.id}.detail`,
    `li.${it.id}.quantity`,
    `li.${it.id}.unitPrice`,
  ]);
  return [...base, ...items];
}

/** Paths the AI actually populated (non-empty) in the original draft. */
export function aiFilledPaths(original: Invoice): Set<string> {
  const set = new Set<string>();
  for (const k of trackedPaths(original)) {
    const v = getByPath(original, k);
    if (v !== null && v !== undefined && String(v).trim() !== "") set.add(k);
  }
  return set;
}

export interface EditStats {
  filled: number;
  edited: number;
  changedPaths: string[];
}

/** Of the fields the AI filled, how many the user changed. */
export function computeEditStats(
  final: Invoice,
  original: Invoice,
  aiFields: Set<string>,
): EditStats {
  const changedPaths: string[] = [];
  aiFields.forEach((k) => {
    const a = getByPath(original, k);
    const b = getByPath(final, k);
    if (String(a ?? "") !== String(b ?? "")) changedPaths.push(k);
  });
  return { filled: aiFields.size, edited: changedPaths.length, changedPaths };
}
