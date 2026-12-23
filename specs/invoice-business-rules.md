# Invoice business rules

## Monthly process

The user starts invoice creation manually. Automatic monthly draft creation is an early follow-up after the first release.

1. Select a client with Solidtime billing and a billing month. The default month is the previous calendar month. Beispiel is the initial Solidtime-linked client. If a draft already exists for the selected client and month, refresh that draft.
2. Get work durations and tasks from Solidtime for the selected client and period.
3. Group work by Solidtime project.
4. Calculate the invoice amounts. Let the user review and edit the draft.
5. Finalize the invoice.
6. Generate a single PDF containing the invoice followed by a German detailed work report from the saved time entries.
7. Preview the complete PDF, then send it by email and record the result.

## Confirmed rules

- The invoice number uses the format `sequence/year`, for example `10/2026`. Increase the sequence for each invoice. Start at 1 each calendar year, based on the invoice issue date. An invoice for December 2026 issued on 3 January 2027 uses `1/2027` if it is the first invoice issued in 2027.
- Importing a previous invoice increases its issue-year counter if necessary. Use the next available sequence for a new invoice. Allow the user to configure the next sequence manually to account for invoices that are not yet imported. A manual setting can increase or decrease the next sequence, provided it exceeds the highest issued direct invoice number for that year. For example, importing `10/2026` and `11/2026` makes the minimum next number `12/2026`. A higher configured sequence can be reduced to `12` before another invoice is issued.
- Use the current date as the invoice issue date. The billing period can be a different month or year.
- Use Solidtime projects as invoice row groups. The example contains Backend, Frontend, Code Supervision and Dev Ops.
- Import only completed billable time for the Solidtime client ID mapped to the selected application client. Use `Europe/Berlin` for calendar month boundaries and the current date. Assign each entry to the month in which it starts, as Solidtime does. Use its recorded duration in full. Group durations by project.
- Preserve the exact duration in seconds. Sum the exact durations for each project, then round the project total to the nearest minute. Use the rounded project duration to calculate the invoice row amount and display its hours and minutes.
- Generate invoices for clients that explicitly use Solidtime as their billing source. Beispiel is the only such client initially. Configure one hourly rate per Solidtime-billed client, used for all its project rows. The example rate is 40,00 EUR per hour. Configure its VAT rate separately, because it can change over time. Do not define business-wide default rates or per-project rate overrides.
- Junico clients remain managed in Junico. Import their financial data, including invoices with no VAT. The sample invoice for Muster-Tech GmbH states an exemption for teaching services under § 4 Nr. 21 UStG. Preserve the VAT amount and the original tax treatment stated on each document. The associated Junico Community Fee can have VAT even when the income invoice is exempt.
- Preserve the German invoice layout from [10_Oktober.pages](../examples/10_Oktober.pages). HTML-to-PDF generation is approved if the layout is preserved.
- The application interface uses English. Invoice documents and generated emails use German. Multilingual support is outside the first release.
- Keep previous invoices available for future reports and tax functions.
- Support assisted import of previous invoice PDFs with automatic field extraction, manual corrections and user approval. Require the existing invoice number, issue date, billing month, net amount, VAT amount and PDF. Calculate the gross amount and associate the invoice with its client during review. Accept the payment date when known. Project details and work hours are optional. Preserve the original invoice number and reject duplicates. Allow approval of all valid documents in one action.

## Document layout

Reference: `examples/10_Oktober.pages`, including its embedded full-page preview.

The matching exported document is `examples/direct-october.pdf`. Its first page is the invoice; it also contains a nearly empty second page and a five-page Solidtime Detailed Report. The invoice template should avoid an unintended additional blank page. Generate the detailed work report within the application, using the same saved time entries as the invoice. Include the billing period, project, date, start and end times, task, entry description, exact duration and total recorded duration. Display dates and times in Europe/Berlin. Use German labels and A4 print styles.

- A4 portrait, German text, black sans-serif body text, thin horizontal rules and page number at the bottom.
- Two-column header. Sender name and recipient company/address on the left. Sender address, telephone, email, tax number and invoice number on the right.
- Right-aligned issue location and date, such as `Stuttgart, den 03.11.2026`.
- Bold title in the format `Rechnung für Oktober 2026`.
- German salutation and introduction.
- Five table columns: Projekt, Stunden, Minuten, Stundensatz, Vergütung.
- Totals: Nettobetrag, Zzgl. Umsatzsteuer (19%), Bruttobetrag, with horizontal rules around the gross amount.
- Payment instructions, payment period, bank name, IBAN, BIC and closing text. Preserve the wording and position from the example.
- Format dates and monetary amounts as in the German example. Support additional project rows and longer values.

## Calculation reference

The October example contains these values.

| Project | Hours | Minutes | Activity | Rate (EUR) | Displayed amount (EUR) |
|---|---:|---:|---|---:|---:|
| Backend | 20 | 16 | Analyse | 40,00 | 810,67 |
| Frontend | 2 | 50 | Analyse | 40,00 | 113,33 |
| Code Supervision | 35 | 15 | Besprechungen | 40,00 | 1410,00 |
| Dev Ops | 10 | 20 | Wartung | 40,00 | 413,33 |

The document shows 2747,33 EUR net, 521,99 EUR VAT at 19%, and 3269,32 EUR gross. The displayed row amounts sum to 2506,95 EUR. Preserve the financial values of imported historical invoices as shown in the original document, including this rounding difference.

For new invoices, apply the confirmed financial calculation rules:

1. Calculate each row amount from its rounded project duration and hourly rate. Round the amount to two decimal places.
2. Sum the rounded row amounts to calculate the net total.
3. Calculate VAT from the net total and round it to two decimal places.
4. Add the net and VAT amounts to calculate the gross total.

Use the October document as a calculation test. Under the new rules, its expected amounts are 2506,95 EUR net, 521,99 EUR VAT and 2983,27 EUR gross.

The example shows a 30-day payment period. The current rate, VAT rate, currency and payment period are initial settings based on the example.

## Required data

Business settings: name, address, telephone, email, tax number, bank name, IBAN, BIC, issue location and payment period.

## Client billing sources

Each client has an independent application ID, company name and address, and a billing source of `solidtime` or `pdf`. Clients using `solidtime` require an explicit `solidtimeClientId` selected from the configured Solidtime organization, an invoice recipient email, hourly rate and VAT rate. Store the mapping on the client record. Client names can differ between the application and Solidtime. Use the mapped ID for time entry and report requests.

Clients using `pdf` receive their invoices through external processes, such as Junico. Their financial data comes from imported invoices. Solidtime tracking for these clients can be incomplete. Their generated-invoice billing settings and Solidtime mapping are unnecessary. PDF imports also support historical invoices for Solidtime-billed clients. During import review, associate the document with an existing application client or create a new client if necessary. Name matching can suggest a client for review.

Initial configuration: Beispiel uses `solidtime`; Musterfirma and Muster-Tech use `pdf`.

Every client requires an explicit billing source.

Invoice data: number, issue date, billing period, copies of business and client details, project rows, saved time entries with task names and descriptions, durations, rates, amounts, currency, VAT and tax treatment, payment due date, status, documents and email history. Imported Junico fees also retain the related income invoice number, fee base, fee percentage and expected payout when stated.

## Invoice lifecycle

| Status | Allowed actions |
|---|---|
| Draft | Edit, regenerate, delete |
| Finalized | Preview, download, send |
| Sent | Download, mark as paid |
| Paid | View, download |

- Assign the permanent invoice number and current issue date when the user finalizes the draft. Use an atomic yearly counter and a unique index to prevent duplicate numbers.
- Preserve the finalized invoice data and PDF when settings or Solidtime data change later.
- Cancellation and correction of issued invoices is not part of the first release; the user has not needed it so far. The original document always stays preserved. A wrong draft is deleted. A finalized invoice can regenerate its PDF with the same number. If cancellation or correction becomes necessary later, add a cancelled status and a linked correction or cancellation record that preserves the original document and, for a correction, issues a new draft. The yearly counter never decreases.
- Require a user preview and explicit send action. Mark the invoice as sent only after SMTP confirms acceptance. Record each send result. Treat all SMTP errors as failed sends and allow the user to retry. The user accepts the rare possibility of duplicate email if SMTP accepts a message but confirmation is lost. Intentional resending is deferred. The user can download the stored PDF and send it manually if another copy is needed.
- Record the actual payment date manually when the user marks an invoice as paid. Imported historical invoices are approved as paid directly; their payment date may be unknown and can be added later when known. For direct invoices, use the invoice gross amount as the received amount. For Junico invoices, retain the full invoice as income and the linked Community Fee as an expense. Calculate the bank payout from their gross amounts. Retain the fee VAT. The deductible input VAT derives from the linked income invoice's tax treatment: deductible in full when the income invoice charges VAT, excluded when the income invoice is exempt (§ 15 Abs. 2 UStG). See [PDF import](pdf-import.md). Partial payments and manual payment amount overrides are outside the first release.

## Email delivery

- Use the confirmed one-line German body `Anbei die Rechnung für {month} {year}` with the German billing month name and billing year. For example, `Anbei die Rechnung für Oktober 2026`.
- Delivery uses Nodemailer with SMTP settings supplied through server-side environment variables. External connection configuration uses environment variables. Per-client Solidtime mappings are client settings.
- Use the recipient from client settings, subject `Rechnung für {month} {year}`, and attachment filename `Rechnung_{sequence}-{year}.pdf`. Attach the complete invoice PDF with the application-generated work report. Allow review and editing before sending.

## Junico and PDF import extension

The user also bills clients through Junico and downloads invoices from its website. Invoice creation and delivery for these clients remain in Junico. The first release must support imports of both Junico client invoices (income) and Community Fee invoices (expenses), with multiple PDF uploads in one operation. See [PDF import](pdf-import.md) for the confirmed import process and example documents.

## Dashboard rules

- Show revenue, expenses, cash received, outstanding invoices and recorded billable hours in the primary financial view.
- Show monthly revenue and expenses and revenue by client, with year, month and client filters.
- Group output VAT and deductible input VAT in a separate tax section. Keep detailed tax calculations for the future tax module.
- Use recorded invoice and expense amounts for financial totals. Use actual payment dates for cash received. Paid invoices with an unknown payment date count as cash received in their billing month. Include Junico income and fees separately, with the bank payout calculated from them. Historical invoices without work-hour data contribute to financial totals; indicate incomplete work-hour data when applicable.
