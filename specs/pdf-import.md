# PDF import and Junico

Status: Planning. Assisted PDF import and bulk approval are confirmed.

## Scope

The user creates invoices through two processes. The application will generate direct invoices for clients with an explicit Solidtime billing source, initially Beispiel. Junico will continue to generate and deliver invoices for work billed through that platform. The user will download Junico documents and import them into the application. The first release includes both Junico client invoices and Community Fee invoices, and supports multiple PDF uploads in one operation. Clients with incomplete time tracking use PDF imports as their billing source.

Junico documents include client invoices issued on behalf of the freelancer and separate Community Fee invoices. Junico also supports its own invoice numbering sequence. The public website search did not identify public API documentation for invoice retrieval. Use the PDF download workflow for the initial plan.

Source: [Junico payment and invoicing help](https://www.junico.de/hilfe/freelancer/bezahlung/ablauf-der-bezahlung).

## Confirmed import process

1. Select one or more original invoice PDFs in one operation. The files stay in the browser during review.
2. Extract text and its position on each page. Check for structured invoice data in the PDF when available.
3. Identify the document format. Use a parser for the existing direct invoice layout, Junico client invoices or Junico Community Fee invoices.
4. Populate the financial data, dates, invoice number and parties where available.
5. Show all uploaded documents, extracted fields and validation errors in one review view. Allow the user to inspect the original PDF, correct values and complete missing fields.
6. Validate amounts and detect duplicates by invoice number and issue year. Allow individual approval or approval of all valid documents in one action. Keep invalid documents available for correction. Approval stores the original PDF and creates the approved records in one transaction; nothing is persisted before approval, so reloading the page discards the review. A failed approval keeps the remaining documents in the review view for retry.

Use the same import service for historical direct invoices and Junico documents. Preserve manual data entry for documents the parser cannot read. Evaluate PDF.js (`pdfjs-dist`) for text extraction after reviewing representative PDFs. Evaluate OCR only if the documents contain scanned images.

## Data model proposals

- Record the document source (direct or Junico), original invoice number, issue date, billing period, invoice parties, currency, net amount, VAT and gross amount. Associate each imported income document with an application client during review. Suggest existing clients by name or allow creation of a new PDF-billed client. Preserve the original invoice parties on the document. Historical imports can also belong to Solidtime-billed clients.
- Preserve original invoice numbers. Distinguish the direct yearly numbering sequence from Junico's numbering sequence. Update the direct counter only for imports that belong to it.
- Preserve the original financial values of imported documents. Validate them against the document totals and show rounding differences for user review. Apply the new invoice calculation rules only when generating new invoices.
- Support invoices with no VAT. One Junico client currently has this tax treatment. Preserve the VAT rate when stated, VAT amount, and any tax treatment or explanatory text shown on each invoice. Do not assume the reason for zero VAT. Verify this extraction against representative Junico PDFs.
- Preserve the original PDF. Detect duplicates at approval by invoice number and issue year, so multiple PDF versions of the same invoice count as duplicates.
- Keep payment dates as editable data. Do not infer receipt of payment from the invoice date. For a paid Junico invoice, use its gross amount less the linked gross Community Fee as the payout amount. When the fee document is missing, show the payout as pending calculation until the fee is linked. Preserve the original expected payout from the fee document as a reference.
- Classify direct invoices and Junico client invoices as income documents. Classify Junico Community Fee invoices as expense documents. Preserve their amounts separately for future financial reports.
- For each expense invoice, retain net amount, VAT charged, gross amount and confirmed deductible input VAT (Vorsteuer) as separate values. Record the user's deduction decision during import review. Support the full VAT amount, no deduction, or a partial deductible amount within the VAT charged. Preserve the decision and the reason or explanatory note for future tax calculations.
- Supply concise guidance during expense review. Under § 15 Abs. 1 UStG, input VAT on eligible business purchases can generally be deducted when the required invoice is available. Under § 15 Abs. 2 UStG, VAT on purchases attributable to VAT-exempt supplies is generally excluded. Under § 15 Abs. 4 UStG, allocate input VAT for mixed use. For the supplied examples, a fee directly attributable to the taxable work for Musterfirma would generally permit deduction; a fee directly attributable to the exempt teaching work for Muster-Tech would generally exclude deduction. Show the related income invoice and its tax treatment when available, and ask the user to confirm the proposed deductible amount. If the related invoice is missing or tax treatment is unclear, allow the decision to be reviewed after linking and display it as unconfirmed until then.
- Treat the full client invoice as income and the gross Community Fee as a separate expense. The bank payout is their difference. Preserve the full amounts and confirmed input VAT separately for future bookkeeping and tax calculations. Do not equate bank payout with total income or assume that the full fee VAT is deductible.

References: [Junico bookkeeping guidance](https://www.junico.de/hilfe/freelancer/bezahlung) and [§ 15 UStG](https://www.gesetze-im-internet.de/ustg_1980/__15.html).

## Verified example formats

All four example PDFs are A4 documents with extractable text and no embedded files. The three Junico documents have one page each. The direct invoice has seven pages. Select the parser by the document content and retain the complete original file. These samples do not require OCR.

| File in `examples/` | Document type | Invoice number | Issue date | Billing period | Net (EUR) | VAT (EUR) | Gross (EUR) |
|---|---|---|---|---|---:|---:|---:|
| `direct-october.pdf` | Direct income | 10/2026 | 03.11.2026 | October 2026 | 2747,33 | 521,99 | 3269,32 |
| `Junico Rechnung JU-2600000001_With_VAT.pdf` | Junico income, 19% VAT | JU-2600000001 | 01.02.2027 | January 2027 | 690,00 | 131,10 | 821,10 |
| `Junico Rechnung JU-2600000002.pdf` | Junico income, VAT exempt | JU-2600000002 | 01.02.2027 | January 2027 | 560,00 | 0,00 | 560,00 |
| `Junico Rechnung 2711000001_JU-2600000002_Community_Fees.pdf` | Junico expense, 19% VAT | 2711000001 | 01.02.2027 | January 2027 | 56,00 | 10,64 | 66,64 |

### Direct invoice parser

- Identify `Rechnungsnummer`, `Rechnung für {month} {year}`, and the totals labeled `Nettobetrag`, `Umsatzsteuer` and `Bruttobetrag`. Extract the recipient, issue date, payment period and project rows, including rates.
- The example contains the invoice on page 1, an almost empty second invoice page, and a five-page Solidtime **Detailed Report** starting on page 3. Use the invoice pages for the invoice number and accounting amounts. Preserve the appended report as part of the original PDF. Do not treat report costs as additional invoice amounts.
- The report shows a total duration of 68:40:54 and a total cost of 2506,88 EUR. The invoice shows 68 h 41 min and 2747,33 EUR net. These are distinct source values. Preserve each if extracted; use the invoice amounts for financial history.

### Junico Honorar parser

- Identify `Rechnung` and `Honorar` together with `Rechnungsnummer` and `Leistungszeitraum`.
- Extract the actual client from `Leistungsempfänger:in`. The header `Im Namen und für Rechnung von` identifies the freelancer; the footer identifies Junico as the document issuer and the payment section identifies Junico as the bank account recipient.
- Extract description, hours, hourly rate, displayed line amount, recipient VAT ID when present, issue date, billing period, payment period and explicit due date.
- The taxed example is for Musterfirma Solutions GmbH. Its item is Musterprojekt, 11,5 decimal hours at 60,00 EUR. Extract decimal hours as printed, without treating 43 as minutes. The due date is 03.03.2027. Totals use `Netto`, `19 % USt.` and `Brutto`.
- The exempt example is for Muster-Tech GmbH. Its item is Workshops, 14 hours at 40,00 EUR. Its due date is 15.02.2027. The sole total is `Gesamt` and the tax text states `Steuerfreie Unterrichtsleistung gemäß § 4 Nr. 21 UStG.` Record the original exemption text, net = gross = 560,00 EUR and VAT amount = 0,00 EUR. Use a distinct tax treatment for exemption rather than treating it as a taxable supply with a zero rate.

### Junico Community Fee parser

- Identify `Rechnung` and `Community Fee` together with `Rechnungsnummer` and `Community Fee zur Rechnung`.
- Record Junico GmbH as the supplier and the freelancer as the recipient. The fee has its own invoice number `2711000001` and references income invoice `JU-2600000002`. Preserve both numbers and link the expense to the related income invoice when available; support either import order.
- Extract the fee base (560,00 EUR), percentage (10%), net fee (56,00 EUR), VAT (10,64 EUR at 19%) and gross fee (66,64 EUR) separately. The fee VAT is independent of the referenced income invoice tax treatment.
- The example fee relates to the VAT-exempt Muster-Tech income invoice. Suggest 0,00 EUR deductible input VAT, with the related exemption and § 15 Abs. 2 UStG shown during review. If the user confirms this treatment, the full 66,64 EUR is the expense amount including non-deductible VAT for the future tax calculation.
- Extract the stated expected payout (431,69 EUR) as a separate value, equal to 560,00 EUR less 66,64 EUR. The document says that the fee is deducted at payout and no separate transfer is required. Do not use the expected payout as proof of payment or as the gross income amount.

## Verification before implementation

- Use these four files as parser test references, including the original rounding difference, decimal hours, exempt invoice, fee link, and combined direct invoice report.
- Verify PDF.js extraction with the production Node.js environment. Parse text by label and position, with manual correction when fields are missing or ambiguous. Detect actual embedded structured invoice data in future PDFs when present.
- Compare the extracted dates, parties, document identities, amounts and original tax wording against each PDF before accepting the parsers. Verify that batch import can link fees when their income invoices are imported before or after them.

