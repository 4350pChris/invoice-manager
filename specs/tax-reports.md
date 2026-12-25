# Tax reports (UStVA, EÜR)

Status: Step 1 complete (2026-12-25). ERiC/direct submission scrapped the same day — the copy helper is the end state.

The app computes German VAT figures from its own records. Filing happens manually in Mein ELSTER: the user copies the euro values from the Tax page into the UStVA form.

## UStVA (quarterly VAT advance return)

- Soll basis: the invoice issue date decides the period; drafts are excluded.
- Periods: 41–44 (quarters). No Dauerfristverlängerung.
- Kennzahlen: Kz 81/51 for 19% sales, Kz 84/52 for 7% sales, Kz 66 input tax, Kz 83 balance. Other rates produce a warning instead of a Kz.
- All values in whole euros, rounded half away from zero. Kz 83 sums the rounded euro fields so it matches what Mein ELSTER computes.
- Zero-rate (VAT-free) invoices are reported separately — they carry no Kennzahl.
- Regulation besteuert; domestic-only clients, so no ZM/reverse-charge codes.

Implementation: `shared/schemas/tax.ts`, `server/modules/tax/ustva-{calculate,report}.ts`, `server/api/tax/ustva.get.ts`, page `app/pages/tax/index.vue`.

## EÜR mapping (later)

Map income and expense records to official EÜR line numbers so the user can copy values into the EÜR form. Same copy-helper pattern as the UStVA page; no submission.

## Explicitly out of scope

- ERiC / direct ELSTER transmission (scrapped 2026-12-25): a few minutes of copying per quarter does not justify a certificate, Hersteller-ID and a maintained sidecar.
- ESt: remains manual (hundreds of personal fields; the Finanzamt computes the tax).
- GewSt: derives from EÜR profit; only relevant above €24,500 Gewerbeertrag, filed by the Finanzamt process.
- VAT payment (SEPA): manual, outside the app.
