# Invoice AI — Build Prompt Pack

A copy-paste reference for building **Invoice AI** in Claude Code (inside Cursor), following the exact pipeline from NextLeap Session 2 (Navdeep Yadav).

Pipeline order: **Setup → Brainstorm → Design → Plan → Approve → Execute → CLAUDE.md → AI system prompt.**

Each stage below is meant to be pasted into the Claude Code session at the right moment. Read the one-line "WHEN" note before each.

---

## Stage 0 — Setup (run once)

Inside the Claude Code session:

```
/plugin marketplace add obra/superpowers-marketplace
/plugin install superpowers@superpowers-marketplace
```

In a normal terminal (Context7 keeps library docs current):

```
claude mcp add context7 -- npx -y @upstash/context7-mcp@latest
```

Restart Claude. Verify:

```
/plugin
/mcp
```

Set model + effort:

```
/model        (pick Opus)
/effort high
```

Skills you now have from Superpowers: `brainstorming`, `writing-plans`, `using-git-worktrees`, TDD, `execute-plan`. Commands: `/brainstorm`, `/write-plan`, `/execute-plan`.

---

## Stage 1 — Brainstorm (PM skill)

**WHEN:** First real prompt. Forces intent/requirements thinking before code.

```
I want to build an AI invoice maker called Invoice AI that lets people speak or
write a plain-text description and turns it into a clean, structured invoice they
can preview, edit, copy, share via link, and download as PDF.

At onboarding I want to capture business details once (business name, address,
logo, default currency, payment terms, tax/GST details) so those become defaults
on every future invoice.

Use the brainstorming skill. Help me get this right: what problem it solves, who
it's for, the core V1 scope vs later, the key edge cases, and the metric I should
measure. Ask me as many clarifying questions as you need, one cluster at a time,
before proposing anything. Save the design document when we're done.
```

Then answer its questions as a PM would. Don't let it skip to code.

---

## Stage 2 — Design

**WHEN:** After the design doc is agreed. Pick ONE option.

### Option A — Claude Design (Navdeep's exact method)
Open Claude Design. (Optional, for consistent tokens: drag in a `design.md` — e.g. a design system pulled from a community "design.md" repo such as Linear's, with colors/typography/spacing/radii.) Then paste:

```
Create the UI for an app called Invoice AI that lets users create an invoice from
simple text or voice.

Screens needed:
1. Login — Google sign-in only.
2. Onboarding — capture business name, address, logo, default currency, payment
   terms, tax/GST details. Allow free-text/voice description, not just rigid fields.
3. Invoice composer — a single text/voice box where the user describes the invoice;
   shows a live structured preview beside it.
4. Invoice preview — editable before saving; clean print-ready layout.
5. Send/share — copy a shareable link and download as PDF.

Make it a clickable prototype for both desktop and mobile web. Keep V1 minimal and
fast to use. Use the attached design.md tokens if provided, otherwise a clean
modern baseline.
```

### Option B — In-terminal design.md (no Claude Design)
Paste in the Claude Code session:

```
Before any code, create a design.md for Invoice AI. Include: design principles, a
color palette with hex codes, typography scale, spacing system, border radii,
button variants, and a component list for these screens — login (Google), onboarding,
invoice composer (text/voice), editable preview, share/PDF. Keep it minimal and
modern. Write it to design.md so all future UI work stays consistent.
```

---

## Stage 3 — Plan mode (parallel subagents)

**WHEN:** Design is settled. Enter plan mode with `Shift+Tab` (or `/plan`), then paste:

```
Go into plan mode and create a full implementation plan for Invoice AI based on the
brainstorm design doc and design.md.

Launch multiple sub-agents in parallel to plan faster:
- one to research the best text-to-invoice extraction approach (LLM + structured
  JSON output, schema validation),
- one to plan the preview/edit + PDF + shareable-link flow,
- one to check Firebase auth (Google sign-in) and the Firestore data model.

Have them report back to you, then produce a single ordered checklist. Ask me any
clarifying questions before finalizing. Do NOT write code yet.
```

---

## Stage 4 — Planning answers (decisions to give it)

**WHEN:** When plan mode asks its questions. These mirror the session's V1 calls.

- **Form factor:** desktop + mobile web.
- **Hosting:** Vercel.
- **Auth:** Google sign-in (Firebase Auth → session/JWT handled internally).
- **Database:** Firebase Firestore (collections: `users`, `invoices`; invoice docs hold data + share link; each mapped to a user). Firebase Functions for backend if needed.
- **AI output:** editable before saving.
- **Sending:** shareable link first; PDF download too.
- **Currency:** single currency in V1.
- **AI provider:** Vercel AI SDK routing to OpenAI **or** Anthropic (use whichever key you have — set in `.env`).
- **Validation:** Zod schema as the source of truth for the invoice object.
- **IDs:** nanoid for unique invoice/share IDs.

Then **approve the plan.**

---

## Stage 5 — CLAUDE.md (create AFTER the plan)

**WHEN:** Right after approving the plan (Navdeep's ordering). Paste this, or run `/init` then refine into this.

```
# CLAUDE.md — Invoice AI

## Product
Invoice AI turns a plain-text or voice description into a structured, editable,
shareable invoice. Onboarding captures business defaults once; every invoice reuses
them. V1: single currency, Google sign-in, editable preview, shareable link, PDF.

## Stack
- Next.js (App Router) + TypeScript + Tailwind + React
- Firebase: Auth (Google), Firestore (DB), Functions (backend) + Firebase Admin
- Vercel AI SDK -> OpenAI/Anthropic provider for text->invoice parsing
- Zod for schema validation (single source of truth for the Invoice type)
- PDF renderer for invoice export
- nanoid for unique IDs
- Hosted on Vercel

## Architecture (4 pillars)
1. Auth: Google sign-in -> session/JWT. Sensitive logic stays server-side.
2. Data: Firestore. Collections: users, invoices. Per-user mapping. Store invoice
   data + share link.
3. AI: server route parses raw text into a Zod-validated invoice JSON object.
4. PDF + share: render preview to PDF; generate a shareable link via nanoid.

## Conventions
- Everything in React is a component; keep components small and composable.
- Validate every AI output with Zod before it touches the UI. Never render
  unvalidated model output.
- Keep API keys in .env / server only. Never expose them client-side.
- Prefer Vercel AI SDK structured-output over free-text JSON parsing.
- Use Context7 for current library docs before writing framework code.

## Working agreement
- Big changes go through plan mode first.
- Write/keep tests for the parser and the invoice schema.
- Don't only build the happy path — handle missing fields, relative dates,
  multi-line items, and bad input.
```

---

## Stage 6 — AI system prompt (the invoice parser)

**WHEN:** Editing `app/api/invoice/parse/route.ts`. This is the hardened version of the under-specified prompt shown in the session (the demo returned nulls for invoice number and dates — this fixes that).

```
You convert a freelancer's or business owner's plain-text (or transcribed voice)
description of work into a single structured invoice object.

Rules:
- Output ONLY valid JSON matching the provided schema. No prose, no markdown fences.
- Generate an invoice number if none is given: format INV-{YYYYMMDD}-{short-id}.
- issue_date defaults to today (server date). Output all dates in ISO 8601 (YYYY-MM-DD).
- Resolve relative dates: "due in 14 days" -> issue_date + 14 days as due_date.
  If no due date is implied, default due_date to issue_date + 7 days.
- Currency defaults to the business's default currency from onboarding unless the
  text clearly states another.
- Parse line items: description, quantity (default 1), unit_price, and compute
  line_total and a grand total. Apply tax/GST from business defaults if present.
- Pull payer details (client name/email/address) from the text when available.
- For any field you genuinely cannot infer, set it to null AND append a short,
  specific question to a top-level "clarifying_questions" array (e.g. "What's the
  client's email?"). Never invent client emails, addresses, or amounts.
- Be deterministic: same input should yield the same structured output.

Return the object exactly in this shape:
{
  "invoice_number": string,
  "issue_date": string,         // ISO
  "due_date": string,           // ISO
  "currency": string,
  "business": { "name": string|null, "email": string|null, "address": string|null },
  "client":   { "name": string|null, "email": string|null, "address": string|null },
  "line_items": [
    { "description": string, "quantity": number, "unit_price": number, "line_total": number }
  ],
  "subtotal": number,
  "tax": number,
  "total": number,
  "notes": string|null,
  "clarifying_questions": string[]
}
```

Pair this with a matching **Zod schema** so the route validates the model's JSON before returning it. Ask Claude:

```
Create a Zod schema that exactly matches the invoice JSON above, use it to validate
the AI response in the parse route, and use the Vercel AI SDK's structured-output
mode so the model returns the object directly instead of free-text JSON I have to
parse. If validation fails, return the clarifying_questions to the UI.
```

---

## Stage 7 — Run it locally / deploy (next session)

Deferred in the session, but you'll need:

- `.env` with: Firebase config keys, Firebase Admin service-account, OpenAI **or** Anthropic API key.
- Enable Google sign-in in Firebase Auth; create the Firestore DB; set security rules.
- `npm run dev` to test locally, then deploy to Vercel.

Prompt to get there:

```
Walk me through every environment variable this project needs, generate a .env.example,
tell me exactly where to get each value (Firebase console, Google provider, AI provider),
set Firestore security rules so a user can only read/write their own invoices, and give
me the steps to run locally and deploy to Vercel.
```

---

## Quick reference — Claude Code keys & commands

- `claude` — start. `/login` `/logout`.
- `Shift+Tab` — cycle modes (incl. plan mode). `/plan` also enters it.
- `/agents` — view/create agents. `/effort high|medium|low`.
- `/plugin` `/mcp` — manage plugins / MCP servers.
- `/context` `/usage` — check context/usage.
- `/brainstorm` `/write-plan` `/execute-plan` — Superpowers workflow.
- `Esc` — interrupt the agent mid-run.
- `/resume` — resume a session (e.g. after reopening Cursor's terminal).

## Homework Navdeep set
Understand the difference between a **package vs library vs framework** (e.g. JavaScript = foundation, React = library, Next.js = framework).
