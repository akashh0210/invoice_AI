# Roadmap

## Known simplifications / next phase

### Public share links are permanent, unrevocable capability URLs
**Decision (V1): accepted.** Public invoice pages at `/i/[shareId]` are served from a
`publicInvoices/{shareId}` projection that, by nature of being an invoice, exposes payment
details (bank account / IFSC / UPI) and client PII (name / email / address). The links:

- never expire and cannot be revoked, and
- are directly client-fetchable (`firestore.rules`: `publicInvoices` `allow get: if true`).

This is **acceptable for V1** — the access control is the unguessable nanoid `shareId`
(a capability URL), and exposing the invoice's contents to whoever holds the link is
inherent to sharing an invoice. The audit classified this as a conscious product decision,
not a vulnerability.

**Post-launch hardening:**
- Add share-link **expiry** and **revocation**.
- Serve the projection through the **server route** (the `/i/[shareId]` page already reads
  via the Admin SDK) so the doc isn't directly client-fetchable — i.e. drop
  `publicInvoices` `allow get: if true` and deny direct client reads.
