# Bank sync and payment matching

Status: Implemented. This document describes what was built; open questions from the first live run are listed at the end.

## Scope

The application connects to the user's Trade Republic bank account through Enable Banking. Bank credits that match the expected payout of a sent invoice mark that invoice paid. This removes manual payment tracking for Junico invoices, where the bank payout (gross minus the linked Community Fee), not the gross invoice amount, arrives.

Rejected routes: the official Trade Republic PSD2 API (licensed TPPs only), the official CSV export, and unofficial APIs using app credentials.

## Confirmed decisions

1. Aggregator: Enable Banking, restricted production mode (own accounts only). Self-serve signup, no contract. The Trade Republic connector for Germany is confirmed.
2. No transaction storage: transactions are matched in memory per request and never written to the database. Only opaque dismissed references are stored. This keeps client payment data (names, IBANs, amounts) out of the database.
3. Matching: a credit whose amount equals the expected payout of exactly one sent invoice marks that invoice paid automatically (daily task and, effectively, the same rule a user confirms manually). Ambiguous or unmatched credits stay open for manual review in the settings.
4. Sync trigger: a live fetch when the settings page loads (with a refresh button), plus a daily scheduled task that applies unique matches.
5. `payInvoice` in `server/modules/invoices/payment.ts` stays the only path to `paid`: it updates only invoices with status `sent`, atomically. This is also the duplicate-payment protection; no extra state is needed.

## Consent flow (Enable Banking session flow)

The hosted Enable Banking API is session-based. Keys live in the environment (`NUXT_ENABLEBANKING_APP_ID`, `NUXT_ENABLEBANKING_PRIVATE_KEY`), never in the repository.

1. Every request authenticates with a JWT signed with the application's private key: header `{ typ: 'JWT', alg: RS256 | EdDSA, kid: <app id> }`, claims `iss: enablebanking.com`, `aud: api.enablebanking.com`, `iat`, `exp ≤ iat + 24h`. Ed25519 keys sign with EdDSA, RSA keys with RS256; the key type selects the algorithm.
2. `GET /aspsps?country=DE` lists banks; the user picks one in the connect modal.
3. `POST /auth` with `{ access: { valid_until }, aspsp: { name, country }, state, redirect_url, psu_type: 'personal', psu_id: 'invoice-manager' }` returns the consent URL. The app stores a pending `bank_connections` row keyed by `state` (CSRF binding).
4. The bank redirects to the whitelisted `redirect_url` with `code`/`state`, or `error`/`error_description` on refusal. The whitelisted URI is `https://invoices.ts.ennen.dev/eb/callback` (tailnet host with a public DNS record). Fallback if Enable Banking rejects the tailnet host: a redirect-only Traefik router on `invoices.ennen.dev` in the private infrastructure repository.
5. `POST /sessions { code }` exchanges the code for a session and the account list. The row becomes `authorized` with `session_id`, accounts (uid, IBAN, name, currency), and consent expiry.
6. Consent lasts up to 180 days (requested `valid_until`); after that the user reconnects. `DELETE /sessions/{id}` revokes the consent on disconnect.
7. The application is activated in the Enable Banking Control Panel through "Activate by linking accounts".

## Data model

`server/db/schema/bank.ts`, migrations `0001_bank_sync` + `0002_bank_no_store`:

- `bank_connections` (one active row): `aspspName`, `aspspCountry`, `state`, `status` (`pending`, `authorized`, `expired`, `revoked`, `failed`), `sessionId`, `accounts` (JSON of uid/IBAN/name/currency), `accessValidUntil`, `lastError`, `createdAt`.
- `ignored_bank_transactions`: `externalId` (unique), `createdAt`. Opaque reference strings only; no amounts, names, or IBANs.

## Matching rules

- Only booked credits (`CRDT` + `BOOK`) with a positive amount and a `booking_date` are candidates. Trade Republic sends no `entry_reference` (nor `transaction_id`, `reference_number`, `remittance_information`, or debtor data), so the reference is optional.
- The external reference is `` `${accountUid}:${entry_reference}` `` when the bank provides one, otherwise `` `${accountUid}:${booking_date}:${amountCents}` ``. Two identical payments on one day then share a key.
- The expected payout of a sent invoice is its gross amount. For Junico invoices (`source: 'junico'`) with a linked Community Fee expense (`relatedInvoiceId`), it is income gross minus fee gross. A Junico invoice without a linked fee has an unknown payout; the matcher skips it until the fee is imported.
- Auto-apply (daily task): a credit matching exactly one sent payout calls `payInvoice` with the booking date as payment date. Ambiguous (two or more equal payouts) and unmatched credits are left alone. Dismissed references are skipped.
- Manual review (settings page): unmatched credits are listed with the sent invoices of equal payout as candidate buttons. Applying a candidate opens a confirm modal with the payment date prefilled from the booking date and pays through the normal payment flow. Dismissing a credit stores its external reference so it stops appearing.

## Interfaces

- `GET /api/bank/aspsps`: banks available in Germany.
- `POST /api/bank/connect { name, country }`: starts the consent flow, returns the consent URL.
- `GET /eb/callback` (server route, whitelisted redirect target): exchanges the code, records success or failure, redirects to `/settings?bankConnected=1` or `/settings?bankError=...`.
- `GET /api/bank/status`: the single connection row or `null`.
- `DELETE /api/bank`: revokes the consent (best effort) and removes the connection.
- `GET /api/bank/transactions`: live fetch + match; returns `{ transactions: [{ transaction, candidates }] }`.
- `POST /api/bank/transactions/ignore { externalId }`: dismiss a credit.
- Manual apply uses the existing `POST /api/invoices/{id}/pay` with a payment date; there is no bank-specific apply endpoint.
- Scheduled task `sync-bank-transactions`, daily at 05:00: runs the auto-apply pass, returns `{ applied }` or `{ error }`. Bank rate limits (~4 background fetches per day per account) are respected by design: one scheduled fetch plus manual fetches.

## User interface

A bank section in `app/pages/settings.vue` (component `app/components/settings/BankConnection.vue`):

- Connection card: status alerts (pending/failed/inactive), bank name, consent expiry, account list, connect/reconnect modal with the bank picker, disconnect button, refresh button.
- Incoming payments list (shown when connected): unmatched credits with amount, date, sender, and reference; candidate buttons per equal-payout invoice opening the confirm modal; ignore button; a hint when no sent invoice matches.

## Deployment prerequisites

- Enable Banking application ID and private key in the environment (dev `.env`, prod compose env).
- Migrations `0001_bank_sync` and `0002_bank_no_store` applied to the target database in order (`applyMigrationsDuringBuild` is false; apply before or during deploy).
- The redirect URI `https://invoices.ts.ennen.dev/eb/callback` whitelisted in the Enable Banking application.

## Findings from the first live run

- Trade Republic sends no `entry_reference`, `transaction_id`, `reference_number`, `remittance_information`, or debtor fields — only the amount, indicator, status, and booking date. Matching uses the date+amount fallback key, and the settings list shows no sender.
- `psu_id: 'invoice-manager'` is accepted for a personal connection.
- `https://localhost:3000/eb/callback` was added as a second whitelisted redirect URI and was accepted in restricted mode.
- Trade Republic caps consent validity at 90 days; Enable Banking rejects a longer `valid_until`.

## Watchpoints

- The bank returned exactly 100 transactions with no `continuation_key`; possibly a silent history cap, unverified.
- Consent expires after 90 days; reconnect from the settings page.
- Two identical payments on one day share one fallback key; ignoring one hides both.

Sources: [Enable Banking quick start](https://enablebanking.com/docs/api/quick-start/), [Enable Banking linked accounts](https://enablebanking.com/docs/api/linked-accounts/), [GoCardless Bank Account Data](https://docs.gocardless.com/bank-account-data/), Trade Republic PSD2 developer pages (open-banking.traderepublic.com).
