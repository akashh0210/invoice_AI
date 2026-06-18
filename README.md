<div align="center">

# 🧾 Invoice AI

**Speak or type one messy sentence. Get a clean, professional, shareable invoice in seconds.**

[![Live](https://img.shields.io/badge/Live-invoice--ai--navy.vercel.app-bf6038?style=for-the-badge)](https://invoice-ai-navy.vercel.app)

[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%7C%20Firestore-FFCA28?logo=firebase&logoColor=black)](https://firebase.google.com)
[![Vercel AI SDK](https://img.shields.io/badge/Vercel%20AI%20SDK-v5-000000?logo=vercel&logoColor=white)](https://sdk.vercel.ai)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed-Vercel-000000?logo=vercel&logoColor=white)](https://vercel.com)

### ▶︎ **[Try it live → invoice-ai-navy.vercel.app](https://invoice-ai-navy.vercel.app)**

</div>

---

## The problem

Indian freelancers and solopreneurs bill a handful of clients a month. Today they either
fight an accounting tool built for registered businesses, or hand-make invoices in Word —
slow, fiddly, and amateur-looking. **Invoice AI turns a plain-text or spoken description of
the work into a structured, editable, shareable invoice** — so billing takes seconds, not
fifteen minutes.

> Onboarding captures business defaults once (name, address, payment terms, tax). Every
> invoice reuses them.

## The North Star metric ⭐

The product is measured by the **voice-to-final edit ratio** — *of the fields the AI filled,
how few the user had to change.* It's instrumented from day one: every finalized invoice
stores the AI's original draft and diffs it against the user's final values. Parsing quality
**is** the product, and the app **never fabricates data** — a field it can't infer is left
blank with a specific clarifying question, never an invented email or amount.

## ✨ Features

| | |
|---|---|
| 🎙️ **Voice or text input** | Describe the invoice by speaking (Web Speech API) or typing — same parse pipeline underneath. |
| 🧠 **AI extraction** | One messy sentence → line items, quantities, prices, tax, relative dates ("due in 14 days", "next Friday"), client details. |
| 🔒 **Never invents data** | Missing field → `null` + a specific clarifying question. Money and dates are **recomputed server-side** — model arithmetic is never trusted. |
| ✏️ **Editable preview** | Inline-editable invoice document with AI-filled fields highlighted and a live edit-ratio counter. |
| 🔗 **View-only share links** | Unguessable `/i/[shareId]` page backed by a minimized, owner-data-safe projection. |
| 📄 **PDF export** | Server-rendered PDF with a registered Noto Sans weight so the ₹ glyph renders crisply (not a tofu box). |
| 📚 **Invoice history** | Owner-scoped list of past invoices. |
| 🛡️ **Hardened** | Google sign-in via verified session cookies, owner-scoped Firestore rules, per-user rate limiting, input caps. |

## 🏗️ Architecture

Four pillars:

1. **Auth** — Google sign-in → Firebase **session cookie** verified server-side by the Admin
   SDK. `uid` is always derived on the server, never trusted from the client. Middleware
   (Next 16 "proxy") only redirects; it is *not* the security boundary.
2. **Data** — Firestore: `users/{uid}` (business defaults), `invoices/{id}` (full Zod object
   + `ownerUid` + edit-ratio snapshot, owner-scoped), and a `publicInvoices/{shareId}`
   projection (client-safe fields only) for the public share page.
3. **AI** — `POST /api/invoice/parse` loads the user's defaults, calls the Vercel AI SDK's
   `generateObject` with a **Zod schema as the single source of truth**, then recomputes all
   money (integer paise), dates, and the invoice number server-side. Provider is
   auto-selected from whichever API key is present (**Gemini** / Anthropic / OpenAI).
4. **PDF + share** — the same `Invoice` object renders to a PDF via `@react-pdf/renderer`
   (Node runtime) and to the read-only share page.

## 🧰 Tech stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript, Tailwind v4
- **Auth & data:** Firebase Auth (Google), Firestore, Firebase Admin
- **AI:** Vercel AI SDK v5 · `generateObject` + Zod · Gemini `gemini-2.5-flash` (default)
- **PDF:** `@react-pdf/renderer` v4 (static Noto Sans for ₹)
- **Voice:** Web Speech API (feature-detected, graceful fallback to text)
- **IDs:** `nanoid` · **Hosting:** Vercel

## 🔐 Security highlights

- `uid` derived from a server-verified session cookie — never from the client.
- Owner-scoped Firestore rules; `ownerUid` immutable on update; rate-limit counters server-only.
- Public share projection is **minimized** (no `ownerUid`, AI draft, source text, or analytics).
- All money recomputed server-side; AI output **always** validated through Zod before it touches the UI.
- API keys are server-only; only intentional `NEXT_PUBLIC_*` Firebase web config reaches the client.
- Per-user rate limiting + input caps protect the shared AI quota (availability, not just cost).

## 🚀 Run locally

```bash
git clone git@github.com:akashh0210/invoice_AI.git
cd invoice_AI
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:3000
```

**Environment variables** (`.env.local`):

```bash
# Firebase web config (public identifiers) — Firebase console → Project settings
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=

# Firebase Admin (server-only) — Project settings → Service accounts
FIREBASE_ADMIN_PROJECT_ID=
FIREBASE_ADMIN_CLIENT_EMAIL=
FIREBASE_ADMIN_PRIVATE_KEY=        # one line, literal \n for newlines, no quotes

# AI provider — set ONE (auto-selected; Gemini preferred). Get a key at aistudio.google.com/apikey
GOOGLE_GENERATIVE_AI_API_KEY=
```

In the Firebase console: enable **Google** sign-in, create the **Firestore** database, deploy
the rules (`firebase deploy --only firestore:rules`), and add your domain under
**Authentication → Authorized domains** (this includes `localhost` for dev and your Vercel
domain for production).

## ✅ Testing

```bash
npm run test       # unit tests — schema, money math, server-side assembly
npm run typecheck  # strict TypeScript
```

The parser is also validated by a live smoke suite (`scripts/smoke-extract.ts`) that runs the
real extraction pipeline against the AI provider over 10 edge cases — missing fields, relative
and past dates, ambiguous quantities, currency overrides, garbage input, and more.

## 🗺️ Roadmap

Conscious V1 simplifications and the next phase are tracked in [`docs/ROADMAP.md`](./docs/ROADMAP.md) —
notably share-link expiry/revocation, full GST compliance, Hinglish voice, and logo upload.

---

<div align="center">

Built with care · Next.js 16 · React 19 · Firebase · Vercel AI SDK
**[→ Live demo](https://invoice-ai-navy.vercel.app)**

</div>
