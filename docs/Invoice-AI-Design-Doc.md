# Invoice AI — Design Document (V1 Brainstorm)

*Status: agreed brainstorm output. Feeds Stage 2 (design.md) and Stage 3 (plan mode).*
*Date: 2026-06-13*

---

## 1. The problem

Indian freelancers and solopreneurs (designers, developers, tutors, consultants,
writers) bill a handful of clients a month. Today they either:

- hand-build invoices in Word/Excel/Google Docs — slow, fiddly, and they look amateur; or
- fight an accounting tool (Zoho, FreshBooks, Refrens) that is built for registered
  businesses and feels like overkill — too many fields, too many clicks.

The result: invoicing is a 15-minute chore that feels heavier than the work being billed,
and the output often looks unprofessional.

**The wedge, in one line:** *Describe the work in a sentence — by voice or text — and get a
clean, professional, shareable invoice in seconds.* Speed leads; simplicity and polish follow.

---

## 2. Who it's for

**Primary user (V1 beachhead):** Indian freelancers / solopreneurs.

- Mostly **earn under the ₹20L GST threshold → not GST-registered.** They want a tax line
  *option*, not GST compliance machinery.
- **INR-first**, single currency.
- Think and speak in **English and Hinglish** (V1 ships English; Hinglish is a fast-follow).
- Bill a **small number of clients**, value speed and looking legit over accounting depth.
- On mobile a lot — voice matters most on the go.

**Explicitly NOT the V1 user:** GST-registered agencies needing CGST/SGST/IGST splits, HSN/SAC
codes, and compliance-grade invoices. They're a later expansion, not the beachhead.

---

## 3. Job to be done

> "When I finish a piece of client work, I want to bill them quickly and look professional,
> without learning accounting software, so I get paid and move on."

The magic moment: user speaks/types one messy description → a structured, correct,
editable invoice appears → they tweak one or two fields → share link / PDF. Done.

---

## 4. V1 scope (build this)

**Onboarding (once):** capture business defaults — business name, address, logo, default
currency (INR), default payment terms, optional tax/GST details (free % rate + label).
Allow free-text/voice description, not just rigid fields. These become defaults on every invoice.

**Auth:** Google sign-in only (Firebase Auth).

**Invoice composer:** one text/voice box. User describes the invoice; a **live structured
preview** renders beside it.

- Voice (V1): **browser Web Speech API** for English transcription — free, instant, no infra.
  *(Decision: switch to server-side Whisper when Hinglish lands, since Web Speech handles
  code-mixed speech poorly.)*

**AI parse:** server route turns raw text into a **Zod-validated invoice JSON object**.
- Generates invoice number if missing (`INV-{YYYYMMDD}-{short-id}`).
- Resolves relative dates ("due in 14 days", "next Friday") against server date; ISO 8601 out.
- Computes line totals, subtotal, tax (from business default if set), grand total.
- **Never invents** client emails, addresses, or amounts. Missing field → leave blank +
  append a specific question to `clarifying_questions[]`. **This is the trust contract.**

**Editable preview:** every field editable before saving. One clean, print-ready template,
customized by logo + business defaults.

**Save & history:** invoices stored in Firestore per user. Logged-in user sees a **list of past
invoices** they can reopen and re-share. (Minimal list V1: view + re-share; duplicate/edit-in-place
is a nice-to-have.)

**Share:** **view-only** shareable link via nanoid — client opens read-only, no login,
can view/download. Only the owner can edit.

**Export:** download as PDF.

**Form factor:** desktop + mobile web. **Hosting:** Vercel.

---

## 5. Later (explicitly deferred)

| Deferred | Why not V1 |
|---|---|
| Payments / UPI QR + VPA | Wedge is speed, not collection. High-value fast-follow #1. |
| Full GST compliance (GSTIN, HSN/SAC, CGST/SGST/IGST split) | Beachhead user isn't registered. Add when registered users ask. |
| Hinglish / Hindi voice | Ship English first; schema/prompt designed so it's a prompt tweak + Whisper swap. |
| Multi-currency | Single currency (INR) keeps tax/format logic simple. |
| Multiple templates / theming | One polished template now; colors driven by onboarding so theming is additive later. |
| Recurring invoices, reminders, client CRM | Accounting-tool territory; not the wedge. |
| Link expiry / revocation | Public unguessable link is enough for V1; add expiry when privacy complaints appear. |

---

## 6. Key edge cases (the parser must survive these)

The North Star is edit ratio, so these are not optional — they're the product:

1. **Missing fields** — no client email, no price, no due date. → blank + clarifying question;
   default due date = issue + 7 days only when nothing is implied.
2. **Relative & fuzzy dates** — "due in 14 days", "by month end", "next Friday". → resolve to ISO.
3. **Indian number/amount forms** — "15 hazaar", "fifteen hundred", "1.5 lakh", "₹2,500", "2.5k".
   (English-words + digits in V1; Hinglish words flagged for the Hinglish fast-follow.)
4. **Multi-line items in one breath** — "logo design 5000, two banners at 1500 each,
   and 3 hours of revisions at 800/hr." → split, quantities, per-line and grand totals.
5. **Tax phrasing** — "plus 18% GST", "inclusive of tax", or no mention → apply business default.
6. **Ambiguous quantity vs price** — "two banners 1500" (each? total?). → make a documented
   assumption (quantity × unit price), and surface it so the user can correct in one tap.
7. **Garbage / off-topic input** — "asdf", "what's the weather". → don't fabricate an invoice;
   ask the user to describe the work.
8. **Voice mis-transcription** — homophones, wrong amounts. → the editable preview is the safety net;
   amounts should be easy to scan and fix.
9. **No logo / incomplete onboarding** — invoice still renders cleanly with sensible blanks.
10. **Determinism** — same input → same structured output (low temperature, stable prompt).

---

## 7. Data model (sketch)

```
users/{uid}
  businessName, address, logoURL, defaultCurrency: "INR",
  paymentTerms, taxLabel, taxRate, createdAt

invoices/{invoiceId}          // invoiceId = nanoid (also the share id)
  ownerUid,
  invoiceNumber, issueDate, dueDate, currency,
  business { name, email, address },
  client   { name, email, address },
  lineItems [ { description, quantity, unitPrice, lineTotal } ],
  subtotal, tax, total, notes,
  clarifyingQuestions [],
  shareId, status,             // draft | finalized
  createdAt, updatedAt
```

Zod schema is the single source of truth for the Invoice type; the parse route validates
the model's JSON against it before anything reaches the UI. Firestore security rules:
a user can read/write only their own invoices; shared read is via the public shareId path.

---

## 8. The metric

**North Star — Voice-to-Final Edit Ratio.**
> Of the fields the AI populated, what fraction did the user change before finalizing?
> Lower = the AI nailed it. Target a downward trend as prompts improve.

Concretely: `edits_made / fields_AI_filled` per invoice, averaged across users.
Track the distribution, not just the mean (a few bad parses hide in an average).

**Supporting metrics (guardrails so you don't optimize edit-ratio into uselessness):**

- **Time to first invoice** — seconds from landing to a shared/downloaded invoice (activation;
  proves the speed promise).
- **Completion rate** — % of started invoices that get shared or downloaded (don't just play, finish).
- **Clarifying-question rate** — how often the AI has to ask. Some is healthy (honest); too much
  means the parser is weak or onboarding defaults are thin.
- **Repeat usage** — invoices per user over 30 days (is it a habit or a toy?).

**Instrument from day one:** log AI-filled field values and final field values per invoice so the
edit ratio is computable. You cannot measure this retroactively.

---

## 9. Top risks

1. **Parse quality is the whole product.** If the edit ratio is high, the magic is gone and users
   fall back to templates. Mitigation: tight prompt, Zod validation, structured-output mode,
   a real test set of messy Indian inputs.
2. **Voice accuracy on mobile / Indian English.** Web Speech API may mishear amounts. Mitigation:
   editable preview as safety net; plan the Whisper upgrade path.
3. **Trust on money fields.** One fabricated amount/email and the user never trusts it again.
   Mitigation: the never-invent rule is non-negotiable.
4. **"Looks professional" bar.** The single template must genuinely look better than a Word doc,
   or the polish promise fails. Invest in that one template.

---

## 10. Open questions (revisit before/after plan mode)

- Voice: confirm Web Speech API for V1 vs starting on Whisper (cost/quality tradeoff).
- How are AI-filled vs edited fields logged for the North Star, without storing sensitive data longer than needed?
- Minimum onboarding to first invoice — can a user skip onboarding and fill defaults later?
- Duplicate-invoice action: V1 or fast-follow?

---

## Decisions log (this brainstorm)

| Question | Decision |
|---|---|
| Primary user | Indian freelancers / solopreneurs |
| Core pain | All three; **speed leads** |
| Voice in V1 | Core differentiator — must ship |
| GST depth | Optional simple tax line (compliance later) |
| North Star | Voice-to-final edit ratio |
| Share model | View-only link (owner edits) |
| Payments | Deferred (UPI is fast-follow #1) |
| Language | English first, Hinglish fast-follow |
| History | Yes — list of past invoices |
| Missing fields | Flag + ask, never invent |
| Templates | One clean template (theming later) |
| Voice tech (proposed) | Browser Web Speech API V1 → Whisper for Hinglish |
