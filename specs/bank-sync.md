# Bank sync and payment matching

Status: Planning. All decisions below are confirmed by the user.

## Scope

The application connects to the user's Trade Republic bank account through an open banking aggregator. A sync reads booked transactions and marks sent invoices as paid when a bank credit matches the expected payout. This removes manual payment tracking for Junico invoices, where the bank payout, not the gross invoice amount, arrives.

Rejected routes: the official Trade Republic PSD2 API (for licensed TPPs only, needs eIDAS QSeal certificates), the official CSV export, and unofficial APIs that use app credentials (they violate Trade Republic's terms).

## Confirmed decisions

1. Aggregator: Enable Banking, restricted production mode. Self-serve signup, no contract, free for the user's own linked accounts. The Trade Republic connector for Germany is confirmed. Full (unrestricted) production needs a signed contract and KYB and is out of scope. Fallback: GoCardless Bank Account Data, only usable if an existing account already exists (it has accepted no new sign-ups since July 2025; the former free tier allowed up to 50 bank connections per month).
2. Consent redirect: the application runs inside a VPN (Tailscale, `invoices.example.com`). The redirect URL points to a public forwarding endpoint, `https://invoices.example.com/`, hosted by a redirect-only Traefik router in the private infrastructure repository. It forwards path and query to `invoices.example.com` with a 302. The app itself stays VPN-only. Requires one public DNS record for `invoices.example.com`.
3. Matching: a credit transaction that matches the expected payout of exactly one sent invoice marks that invoice paid automatically. Ambiguous or unmatched credits stay open for manual review.
4. Sync trigger: a manual sync button plus a daily scheduled task.

## Consent flow (Enable Banking)

Details follow the official docs (`enablebanking.com/docs/api/quick-start`), read at implementation time. Shape as researched in December 2026:

1. Signup and application in the Enable Banking Control Panel. A production application activates in restricted mode without contract or KYB.
2. Authentication uses an RSA private key from the application settings to sign a JWT; the API exchanges it for an access token. Keys live in the environment, never in the repository.
3. The Control Panel activates the application once through "Activate by linking accounts" (see `enablebanking.com/docs/api/linked-accounts`): the user links one own account through the Enable Banking and bank consent pages. This activation only switches the application to restricted mode; it does not authorize API access for the application.
4. `GET /aspsps/` lists banks; the Trade Republic institution is identified by name and BIC at link time.
5. `GET /accounts/` lists the linked accounts; `GET /accounts/{uid}/transactions/?date_from=...` returns booked transactions with amount, currency, date, and counterparty (name, BIC/IBAN where available).
6. Consent lasts up to six months for most banks; after that the user re-authenticates through the application's connect flow. The UI shows the consent state and offers reconnect.
7. Banks limit background fetches to about four per day per account. The daily task stays far below that limit.

## Data model

Two new tables in `server/db/schema/bank.ts`:

- `bank_connections` (one active row): institution ID and name, account ID (uid) and IBAN, consent state and expiry, private key reference, last synced at.
- `bank_transactions`: unique external transaction ID, booking date, amount cents, currency, debtor name and IBAN, description, state (`unmatched`, `applied`, `ignored`), matched invoice ID, applied at.

State changes run in one transaction. `payInvoice` in `server/modules/invoices/payment.ts` stays the only path to `paid`: it updates only invoices with status `sent`, atomically.

## Matching rules

- Only credits (positive EUR amounts) are candidates.
- The expected payout of a sent invoice is its gross amount. For Junico invoices with a linked Community Fee expense (`relatedInvoiceId`), the expected payout is income gross minus fee gross. A Junico invoice without a linked fee has an unknown payout; the matcher skips it until the fee exists.
- Auto-apply only when the transaction amount equals the expected payout of exactly one sent invoice. Ambiguity, no match, or a transaction already applied leaves the transaction unmatched.
- Applied transactions are idempotent: the unique transaction ID and the `applied` state prevent duplicate payment marking.
- Manual review lists unmatched credits with the sent invoices of equal amount as candidates. The user applies one candidate (through `payInvoice`) or ignores the transaction. Manual apply does not require uniqueness.

## Interfaces

- `POST /api/bank/connect`: creates agreement and requisition, returns the consent link.
- `GET /api/bank/callback?ref=`: checks requisition status, stores the connection when linked.
- `GET /api/bank/status`: connection state, consent expiry, last sync.
- `POST /api/bank/sync`: fetches transactions, upserts by external ID, runs the matcher, returns a summary.
- `POST /api/bank/transactions/{id}/apply` with an invoice ID: manual apply.
- `POST /api/bank/transactions/{id}/ignore`: manual ignore.
- Scheduled task `sync-bank-transactions`, daily at 05:00, reuses the sync service.

## User interface

- A bank section in `app/pages/settings.vue`: connection status, consent expiry, last sync, connect and reconnect buttons, sync button, and the unmatched transactions list with apply and ignore actions.
- A callback page `app/pages/bank/callback.vue` that finishes the connection and returns to settings.

## Deployment prerequisites (private infrastructure repository)

- A public DNS record for `invoices.example.com` on the VPS.
- Redirect-only Traefik router on the public Traefik: `Host('invoices.example.com')` with a `redirectRegex` middleware to `https://invoices.example.com/$1`. No new container, no public exposure of the app.
- Enable Banking application ID and private key in the compose `.env` file.

Sources: [Enable Banking quick start](https://enablebanking.com/docs/api/quick-start/), [Enable Banking linked accounts](https://enablebanking.com/docs/api/linked-accounts/), [GoCardless Bank Account Data](https://docs.gocardless.com/bank-account-data/), Trade Republic PSD2 developer pages (open-banking.traderepublic.com).
