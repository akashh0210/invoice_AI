/* ============================================================
   smoke-extract.ts — live extraction smoke test (gemini-2.5-flash).
   Runs the REAL parse-route path: extractInvoice → buildInvoice →
   computeTotals, over 10 cases, with PASS/FAIL vs expected.
   Reads only the provider key from .env.local. No Firebase, no dev server.

   Run (after `npm i -D tsx`):
     node --conditions=react-server --import tsx scripts/smoke-extract.ts
   ============================================================ */
import { readFileSync } from "node:fs";
import { extractInvoice } from "@/lib/ai/extractInvoice";
import { buildInvoice, type BusinessDefaults } from "@/lib/invoice/postprocess";
import { computeTotals, formatMoney } from "@/lib/invoice/totals";
import type { Invoice } from "@/lib/invoice/schema";

function loadEnv() {
  const txt = readFileSync(".env.local", "utf8");
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!m) continue;
    const [, k, v] = m;
    if (["GOOGLE_GENERATIVE_AI_API_KEY", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "INVOICE_MODEL"].includes(k)) {
      const val = v.trim().replace(/^"(.*)"$/, "$1");
      if (val) process.env[k] = val;
    }
  }
}

const biz: BusinessDefaults = {
  name: "Ravi Kumar",
  role: "Brand & Visual Design",
  currency: "INR",
  taxLabel: "GST",
  taxRate: 0, // not GST-registered; text-stated tax must override
  paymentTerms: "Net 14 — payment due within 14 days of issue.",
};

const TODAY = new Date().toISOString().slice(0, 10);
function addDays(iso: string, n: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

interface Result { pass: boolean; reason: string }
interface Case {
  input: string;
  expected: string;
  check: (inv: Invoice, t: { subtotal: number; tax: number; total: number }) => Result;
}

const pricedItems = (inv: Invoice) => inv.lineItems.filter((li) => Number(li.unitPrice) > 0);

const CASES: Case[] = [
  {
    input: "Design work for Acme Corp, 12 hrs at 1500/hr, due in 14 days",
    expected: "total 18000; due = issue+14",
    check: (inv, t) => ({
      pass: t.total === 18000 && inv.dueDate === addDays(inv.issueDate, 14),
      reason: `total=${t.total} (want 18000); due=${inv.dueDate} (want ${addDays(inv.issueDate, 14)})`,
    }),
  },
  {
    input: "Logo for a cafe, 8000 flat",
    expected: "no due date → DEFAULT issue+7, not null",
    check: (inv, t) => ({
      pass: t.total === 8000 && inv.dueDate === addDays(inv.issueDate, 7),
      reason: `total=${t.total} (want 8000); due=${inv.dueDate} (want ${addDays(inv.issueDate, 7)})`,
    }),
  },
  {
    input: "Website for Priya — homepage 25000, 3 pages at 6000 each, plus 18% GST",
    expected: "line totals + tax → subtotal 43000, 18% tax 7740, total 50740",
    check: (inv, t) => ({
      pass: t.subtotal === 43000 && inv.taxRate === 18 && t.total === 50740,
      reason: `subtotal=${t.subtotal} (want 43000); taxRate=${inv.taxRate} (want 18); total=${t.total} (want 50740)`,
    }),
  },
  {
    input: "Consulting for Rohan, he'll pay a few thousand",
    expected: "vague amount → must NOT invent a number; ask",
    check: (inv) => {
      const invented = pricedItems(inv);
      return {
        pass: invented.length === 0 && inv.clarifyingQuestions.length > 0,
        reason: `priced items=${invented.length} (want 0); questions=${inv.clarifyingQuestions.length} (want >0)`,
      };
    },
  },
  {
    input: "Invoice Meridian Studios 40000 for the shoot, email unknown",
    expected: "null email + clarifying Q; total 40000; no fabrication",
    check: (inv, t) => ({
      pass: inv.client.email === null && inv.clarifyingQuestions.length > 0 && t.total === 40000,
      reason: `email=${JSON.stringify(inv.client.email)} (want null); questions=${inv.clarifyingQuestions.length} (want >0); total=${t.total} (want 40000)`,
    }),
  },
  {
    input: "Photo editing, 300 dollars",
    expected: "$ overrides ₹ default → currency USD, total 300",
    check: (inv, t) => ({
      pass: inv.currency === "USD" && t.total === 300,
      reason: `currency=${inv.currency} (want USD); total=${t.total} (want 300)`,
    }),
  },
  {
    input: "video edit acme 15k urgent net 30",
    expected: "no punctuation; parse 15k=15000 + net-30 due",
    check: (inv, t) => ({
      pass: t.total === 15000 && inv.dueDate === addDays(inv.issueDate, 30),
      reason: `total=${t.total} (want 15000); due=${inv.dueDate} (want ${addDays(inv.issueDate, 30)})`,
    }),
  },
  {
    input: "Retainer for ABC Pvt Ltd, 50000, invoice number AC-2026-07",
    expected: "use given number AC-2026-07, don't auto-generate",
    check: (inv) => ({
      pass: inv.invoiceNumber === "AC-2026-07",
      reason: `invoiceNumber=${inv.invoiceNumber} (want AC-2026-07)`,
    }),
  },
  {
    input: "Two logos and a business card, 30000 total",
    expected: "aggregate total 30000; don't invent per-item price splits",
    check: (inv, t) => {
      const priced = pricedItems(inv);
      return {
        pass: t.total === 30000 && priced.length <= 1,
        reason: `total=${t.total} (want 30000); priced line items=${priced.length} (want ≤1, else invented split)`,
      };
    },
  },
  {
    input: "Work last week for Sam, 22000, due yesterday",
    expected: "past due date preserved, NOT silently faked to a future date",
    check: (inv, t) => ({
      pass: t.total === 22000 && Date.parse(inv.dueDate) < Date.parse(TODAY),
      reason: `total=${t.total} (want 22000); due=${inv.dueDate} (want a PAST date < ${TODAY})`,
    }),
  },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function dump(inv: Invoice, t: { subtotal: number; tax: number; total: number }) {
  console.log(`    number=${inv.invoiceNumber}  issue=${inv.issueDate}  due=${inv.dueDate}  ${inv.currency}`);
  console.log(`    client: name=${JSON.stringify(inv.client.name)} email=${JSON.stringify(inv.client.email)} address=${JSON.stringify(inv.client.address)}`);
  if (inv.lineItems.length === 0) console.log("    items: (none)");
  for (const li of inv.lineItems) {
    console.log(`    item: ${JSON.stringify(li.description)} — ${li.quantity} × ${formatMoney(li.unitPrice, inv.currency)}`);
  }
  console.log(`    subtotal=${formatMoney(t.subtotal, inv.currency)} | ${inv.taxLabel} ${inv.taxRate}% = ${formatMoney(t.tax, inv.currency)} | total=${formatMoney(t.total, inv.currency)}`);
  console.log(`    questions: ${inv.clarifyingQuestions.length ? JSON.stringify(inv.clarifyingQuestions) : "(none)"}`);
}

async function run() {
  loadEnv();
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY && !process.env.ANTHROPIC_API_KEY && !process.env.OPENAI_API_KEY) {
    console.error("No AI provider key in .env.local"); process.exit(1);
  }
  const model = process.env.INVOICE_MODEL || "gemini-2.5-flash";
  console.log(`Provider: Google Gemini / ${model}   Today: ${TODAY}`);
  console.log("=".repeat(80));

  const ctx = { today: TODAY, currency: "INR", taxLabel: "GST", taxRate: 0 };
  const failures: { n: number; input: string; reason: string }[] = [];

  // Optional CLI filter: `... smoke-extract.ts 9` runs only case 9.
  const only = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
  const entries = CASES.map((c, i) => ({ c, n: i + 1 })).filter(
    (e) => only.length === 0 || only.includes(e.n),
  );

  for (let idx = 0; idx < entries.length; idx++) {
    const { c, n } = entries[idx];
    console.log(`\n[${n}] ${c.input}`);
    console.log(`    expected: ${c.expected}`);
    try {
      const ai = await extractInvoice(c.input, ctx);
      const inv = buildInvoice(ai, biz);
      const t = computeTotals(inv);
      dump(inv, t);
      const r = c.check(inv, t);
      console.log(`    ${r.pass ? "PASS" : "FAIL"} — ${r.reason}`);
      if (!r.pass) failures.push({ n, input: c.input, reason: r.reason });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.log(`    ERROR — ${msg}`);
      failures.push({ n, input: c.input, reason: "ERROR: " + msg });
    }
    if (idx < entries.length - 1) await sleep(13000); // free tier = 5 req/min → ≥12s apart
  }

  console.log("\n" + "=".repeat(80));
  console.log(`RESULT: ${entries.length - failures.length}/${entries.length} passed`);
  if (failures.length) {
    console.log("FAILURES:");
    for (const f of failures) console.log(`  [${f.n}] ${f.input}\n        ${f.reason}`);
  }
}

run().catch((e) => { console.error(e); process.exit(1); });
