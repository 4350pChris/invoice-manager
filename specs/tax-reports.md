# Tax reports (UStVA, EÜR)

Status: Steps 1–2 complete (2026-12-25). ERiC/direct submission scrapped the same day — the copy helper is the end state.

The app computes German tax figures from its own records. Filing happens manually in Mein ELSTER: the user copies the euro values from the Tax page into the UStVA and EÜR forms.

## UStVA (quarterly VAT advance return)

- Soll basis: the invoice issue date decides the period; drafts are excluded.
- Periods: 41–44 (quarters). No Dauerfristverlängerung.
- Kennzahlen: Kz 81/51 for 19% sales, Kz 84/52 for 7% sales, Kz 66 input tax, Kz 83 balance. Other rates produce a warning instead of a Kz.
- All values in whole euros, rounded half away from zero. Kz 83 sums the rounded euro fields so it matches what Mein ELSTER computes.
- Zero-rate (VAT-free) invoices are reported separately — they carry no Kennzahl.
- Regelbesteuerung; domestic-only clients, so no ZM/reverse-charge codes.

Implementation: `shared/schemas/tax.ts`, `server/modules/tax/ustva-{calculate,report}.ts`, `server/api/tax/ustva.get.ts`, page `app/pages/tax/index.vue`.

## EÜR (annual income surplus statement)

Cash basis (§ 11 EStG): income counts when the payment arrives, expenses when paid. Deciding is the payment date; invoices paid without a recorded date fall back to their issue period with a count warning. Expenses use their issue date as the payment proxy.

- Income rows (empty rows filtered): Kz 111 gross income earned while Kleinunternehmer (zero-rate invoices); Kz 112 net of VAT-charged invoices; Kz 140 vereinnahmte USt — BFH VIII B 54/20 makes the Bruttomethode mandatory, ELSTER rejects a filled Kz 112 with an empty Kz 140.
- Expenses group by category (`expenseCategorySchema` on `expenses`): platform_fee → Kz 110 Bezogene Fremdleistungen, software → 228 EDV-Kosten, telecom → 280, travel → 221, office → 229 Arbeitsmittel, equipment → 132 GWG ≤ 800 € netto, other → 183 catch-all.
- Deductible input tax rule (§ 15 (2) UStG): an expense linked to a zero-rate invoice is not deductible — it goes gross in its category line; deductible-VAT expenses go net, their VAT sums into Kz 185 Gezahlte Vorsteuerbeträge.
- Profit: Kz 219 = income sum − expense sum (app data only). No printed line numbers: they shift between the 2025 and 2026 forms; the 3-digit Kennzahlen are stable copy targets.
- Manual entries the app has no data for: Kz 186 USt paid to the FA and Kz 141 refunds (bank transfers, 10-day rules), Kz 122/123 Entnahmen/Einlagen, depreciation for hardware > 800 € net (Anlage AVEÜR), private KV/PV (Vorsorgeaufwand, not a Betriebsausgabe).

Manual expense creation (POST /api/expenses) records non-Junico expenses so the category mapping has real data; Junico fees default to category `platform_fee`.

Implementation: `shared/schemas/tax.ts`, `server/modules/tax/eur-{calculate,report}.ts`, `server/api/tax/eur.get.ts`, shared Tax page `app/pages/tax/index.vue`.

## Explicitly out of scope

- ERiC / direct ELSTER transmission (scrapped 2026-12-25): a few minutes of copying per quarter does not justify a certificate, Hersteller-ID and a maintained sidecar.
- ESt: remains manual (hundreds of personal fields; the Finanzamt computes the tax).
- GewSt: derives from EÜR profit; only relevant above €24,500 Gewerbeertrag, filed by the Finanzamt process.
- VAT payment (SEPA): manual, outside the app.
