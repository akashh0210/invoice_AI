/* ============================================================
   state.jsx — store, seed data, scripted AI parse, helpers, icons
   Exposed on window for the other babel scripts.
   ============================================================ */

const CURRENCY = { INR: { symbol: "₹", locale: "en-IN" } };

function formatMoney(n, currency = "INR") {
  const c = CURRENCY[currency] || CURRENCY.INR;
  const whole = Math.abs(n % 1) < 0.005;
  const num = new Intl.NumberFormat(c.locale, {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
  return c.symbol + num;
}

function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
function todayISO() { return new Date().toISOString().slice(0, 10); }
function addDaysISO(iso, days) {
  const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---- the freelancer's business profile (captured at onboarding) ----
const SEED_BUSINESS = {
  name: "Ravi Kumar",
  role: "Brand & Visual Design",
  monogram: "RK",
  logoUrl: null,
  address: "12, 3rd Cross, Indiranagar\nBengaluru 560038",
  email: "ravi@studiokumar.in",
  phone: "+91 98860 12345",
  currency: "INR",
  terms: "Net 14 — payment due within 14 days of issue.",
  taxLabel: "GST",
  taxRate: 0, // not GST-registered by default
  bankName: "HDFC Bank · Indiranagar",
  bankAcct: "5012 8841 0023",
  bankIfsc: "HDFC0001234",
  upi: "ravikumar@hdfcbank",
};

// onboarding free-text the user "spoke" — parses into the profile above
const ONBOARDING_SPEECH =
  "I'm Ravi Kumar, I do brand and visual design out of Indiranagar, Bengaluru. " +
  "Bill everything in rupees, payment within 14 days, I'm not GST registered.";

// ---- composer example (the magic-moment input) ----
const COMPOSER_SPEECH =
  "Logo design 5000, two banners at 1500 each, 3 hours of revisions at 800 an hour, " +
  "plus 18% GST, due in 14 days.";

// the structured items the parser "streams" out of that sentence
function parsedLineItems() {
  return [
    { id: "li1", description: "Logo design", detail: "Primary mark + wordmark", quantity: 1, unitPrice: 5000 },
    { id: "li2", description: "Banner design", detail: "Social / web banners", quantity: 2, unitPrice: 1500 },
    { id: "li3", description: "Design revisions", detail: "Hourly — 3 hrs @ ₹800", quantity: 3, unitPrice: 800 },
  ];
}

// Build the invoice object the AI returns, plus the set of fields it filled.
function buildSeedInvoice(business) {
  const issue = todayISO();
  const items = parsedLineItems();
  const aiFields = new Set([
    "invoiceNumber", "issueDate", "dueDate", "taxRate",
    ...items.flatMap((it) => [`li.${it.id}.description`, `li.${it.id}.quantity`, `li.${it.id}.unitPrice`]),
  ]);
  return {
    invoice: {
      invoiceNumber: "INV-" + issue.replace(/-/g, "") + "-7K2Q",
      issueDate: issue,
      dueDate: addDaysISO(issue, 14),
      currency: "INR",
      business: { ...business },
      client: { name: "", email: "", address: "" }, // never invented
      lineItems: items,
      taxLabel: "GST",
      taxRate: 18, // text overrode the business default
      notes: "Thanks for the work — looking forward to the next one.",
      clarifyingQuestions: [
        "Who's this invoice for? (client name)",
        "What's the client's email, so they can receive it?",
      ],
    },
    aiFields,
  };
}

// suggestion the user can one-tap to answer a clarifying question (NOT auto-filled)
const CLIENT_SUGGESTION = {
  name: "Anand Sweets Pvt Ltd",
  email: "accounts@anandsweets.in",
  address: "VV Puram, Bengaluru 560004",
};

// ---- totals ----
function computeTotals(inv) {
  const subtotal = inv.lineItems.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0);
  const tax = Math.round(subtotal * (Number(inv.taxRate) || 0)) / 100;
  return { subtotal, tax, total: subtotal + tax };
}

// ---- past invoices for the history screen ----
function seedHistory() {
  const d = (n) => addDaysISO(todayISO(), -n);
  return [
    { id: "h1", number: "INV-20260528-2F9C", client: "Bluewave Studios", amount: 28000, date: d(17), status: "paid" },
    { id: "h2", number: "INV-20260605-9XQ1", client: "Priya Menon (tuition)", amount: 7200, date: d(9), status: "sent" },
    { id: "h3", number: "INV-20260610-4KD7", client: "Anand Sweets Pvt Ltd", amount: 45000, date: d(4), status: "viewed" },
  ];
}

/* ---------------------------------------------------------------
   Icon set — single source for SVGs used across screens
   --------------------------------------------------------------- */
const ICON_PATHS = {
  mic: '<path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10a7 7 0 0 1-14 0M12 17v4M8 21h8"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrowRight: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5m6 6-6-6 6-6"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M17.7 6.3l-2.5 2.5M8.8 15.2l-2.5 2.5"/>',
  sparkle2: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  building: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
  receipt: '<path d="M5 3v18l2-1.2L9 21l2-1.2L13 21l2-1.2L17 21l2-1.2V3l-2 1.2L15 3l-2 1.2L11 3 9 4.2 7 3Z"/><path d="M8 8h8M8 12h8"/>',
  upload: '<path d="M12 17V5m0 0 4 4m-4-4-4 4M5 19h14"/>',
  trash: '<path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14h2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  rupee: '<path d="M7 5h10M7 9h10M16 5c0 4-3 6-7 6h-2l8 8"/>',
  wifi: '<path d="M2 8.5a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 15.5a6 6 0 0 1 7 0M12 19h.01"/>',
  cellular: '<path d="M2 20h2v-4H2zM7 20h2v-8H7zM12 20h2v-12h-2zM17 20h2V4h-2z" stroke="none" fill="currentColor"/>',
  battery: '<rect x="2" y="7" width="18" height="10" rx="2.5"/><rect x="4" y="9" width="13" height="6" rx="1" fill="currentColor" stroke="none"/><path d="M22 10v4"/>',
};

function Icon({ name, className, style, strokeWidth = 1.8 }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"
      dangerouslySetInnerHTML={{ __html: ICON_PATHS[name] || "" }} />
  );
}

function GoogleG({ size = 19 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.1 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.3 17.6 9.5 24 9.5Z"/>
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 6.6-10 6.6-17.5Z"/>
      <path fill="#FBBC05" d="M10.4 28.3c-.5-1.5-.8-3.1-.8-4.8s.3-3.3.8-4.8l-7.8-6.1C.9 16 0 19.9 0 24s.9 8 2.6 11.4l7.8-6.1Z"/>
      <path fill="#34A853" d="M24 48c6.1 0 11.3-2 15-5.5l-7.5-5.8c-2 1.4-4.7 2.3-7.5 2.3-6.4 0-11.7-3.8-13.6-9.3l-7.8 6.1C6.5 42.6 14.6 48 24 48Z"/>
    </svg>
  );
}

Object.assign(window, {
  CURRENCY, formatMoney, fmtDate, todayISO, addDaysISO,
  SEED_BUSINESS, ONBOARDING_SPEECH, COMPOSER_SPEECH,
  buildSeedInvoice, CLIENT_SUGGESTION, computeTotals, seedHistory,
  Icon, GoogleG,
});
