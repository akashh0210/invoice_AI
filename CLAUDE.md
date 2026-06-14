@AGENTS.md

# CLAUDE.md — Invoice AI

## Product
Invoice AI turns a plain-text or voice description into a structured, editable,
shareable invoice. Onboarding captures business defaults once; every invoice reuses
them. V1 target user: Indian freelancers (INR). V1: single currency, Google sign-in,
voice + text input, editable preview, view-only shareable link, PDF download.

The North Star metric is the **voice-to-final edit ratio** — how few AI-filled fields
the user changes after the parse. Parsing quality and never fabricating data are the
core of the product; edit-tracking is instrumented from day one.

## Stack (as installed — newer than typical training data)
- **Next.js 16** (App Router) + **React 19** + **TypeScript** + **Tailwind v4**.
  Next 16 has breaking changes — read `node_modules/next/dist/docs/` before writing
  framework code. Note: dynamic-route `params` and `cookies()` are **async** (await them).
- Firebase: Auth (Google), Firestore (DB), Storage (logos) + Firebase Admin (server).
- **Vercel AI SDK v5** (`ai@^5`) → provider **auto-selected from whichever API key is in
  `.env`** (`@ai-sdk/anthropic` or `@ai-sdk/openai`). Pin v5; v6 is beta and deprecates
  `generateObject`. The AI call is isolated in `lib/ai/extractInvoice.ts`.
- **Zod** = single source of truth for the Invoice type.
- **@react-pdf/renderer v4** for PDF export (register a static Noto Sans weight for ₹).
- **nanoid v5** for invoice/share IDs. Hosted on Vercel.

## Architecture (4 pillars)
1. Auth: Google sign-in → Firebase **session cookie** verified by Admin server-side.
   `uid` is always derived server-side, never trusted from the client. Middleware only
   redirects unauthenticated users; it is not the security boundary.
2. Data: Firestore. `users/{uid}` (business defaults), `invoices/{invoiceId}` (full Zod
   object + ownerUid + shareId + status), and a `publicInvoices/{shareId}` projection doc
   (client-safe fields only) for the view-only share page.
3. AI: `POST /api/invoice/parse` loads user defaults, calls `generateObject` with the Zod
   schema, then **recomputes all money + dates + invoice number server-side**. Returns a
   validated invoice or `clarifying_questions`.
4. PDF + share: render the same Invoice object to PDF via react-pdf; share via the
   unguessable nanoid `shareId` at `/i/[shareId]`.

## Design system (source of truth)
The agreed look lives in the prototype under `design/design.md/app/`:
- `styles.css` — the full token set + component classes (ported to `app/styles.css`).
- `invoice-template.jsx` — the hero `InvoiceDoc` + inline `EditField` + `computeEditStats`.
- `screens.jsx` — Login, Onboarding, Composer, Preview, Share, History.
Reuse these; do **not** rebuild the invoice document in Tailwind. Tailwind is for
incidental layout only.

## Conventions
- Everything in React is a small, composable component.
- **Validate every AI output with Zod before it touches the UI.** Never render unvalidated
  model output. Never trust model arithmetic — `computeTotals()` recomputes money server-side
  (integer paise; `Intl.NumberFormat('en-IN', {currency:'INR'})` for display).
- **Never invent** client emails/addresses/amounts. Missing field → null + a specific
  question appended to `clarifying_questions[]`.
- Keep API keys server-only (`.env`). Never expose them client-side.
- Prefer the AI SDK's structured-output (`generateObject`) over free-text JSON parsing.
- Before writing framework code, check current library docs — Context7 (when the MCP
  server is available) and the bundled `node_modules/next/dist/docs/`. This stack is
  newer than typical training data; don't code framework APIs from memory.

## Working agreement
- Big changes go through plan mode first. The approved plan is at
  `C:\Users\ASUS\.claude\plans\breezy-sauteeing-leaf.md`; the brainstorm is
  `docs/Invoice-AI-Design-Doc.md`.
- Write/keep tests for the parser and the invoice schema (`computeTotals`, date resolution).
- Don't only build the happy path — handle missing fields, relative dates, multi-line
  items, ambiguous qty/price, and bad input (see the plan's edge-case list).
