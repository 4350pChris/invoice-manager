# Architecture and implementation plan

## Scope

Build a personal finance application that first automates the monthly invoice process. Later tax functions will use historical invoice data. See [invoice business rules](invoice-business-rules.md) for workflow and document requirements.

The repository already uses Nuxt 4, Vue 3, Nuxt UI 4, TypeScript, pnpm and Vitest. Keep this foundation.

## Confirmed deployment model

- During development, run Nuxt locally on macOS with a local SQLite database.
- For deployment, use Docker Compose to run Nuxt with a persistent SQLite database file.
- Include the Chromium runtime required for PDF generation in the application container. Use the same invoice template in both environments. Build the production application for the deployment platform so Nitro includes the matching native libSQL binding.
- Use persistent database storage and configuration supplied through environment variables in both environments.
- Deploy the application on the existing private Tailscale network, using the Solidtime deployment in `../infra-repo/solidtime/docker-compose.yml` as the reference. The existing Tailscale Traefik service discovers containers with the `tailscale=true` label on the external `tailscale-traefik_tailscale` Docker network and serves them over HTTPS.
- Connect the application to that external network. Store the SQLite database in a persistent volume. Do not publish application ports to the public internet.
- The first release is a single-user application with no built-in authentication or user management. Access is restricted by the existing Tailscale deployment.
- Database and document backups are managed outside the application. The external backup process must include a consistent SQLite database backup, which includes the stored PDF documents. The first release does not include backup or restore functions in the application or a backup service in Docker Compose.
- The single-stage `Dockerfile` builds the application inside the container, installs Chromium through Playwright, and runs pending database migrations with the official NuxtHub CLI (`nuxt-db migrate`) on every start before the server launches. A GitHub Actions workflow publishes the linux/amd64 image to `ghcr.io/4350pchris/invoice-manager:latest` on pushes to `main`. The deployment compose file lives in the private `infra-repo` repository next to the other services, following their image-based convention, with the application environment in a local `.env` file. The Chromium sandbox is disabled for PDF rendering because the container does not provide the kernel settings it needs.

## Proposed architecture and libraries

Use one Nuxt application with a Nitro backend. Keep business logic in backend modules and use API handlers for request validation and service calls. Keep UI logic in Vue components.

| Function | Proposed technology |
|---|---|
| Database | SQLite with NuxtHub |
| Database access | Drizzle ORM through NuxtHub with libSQL |
| Validation | Zod |
| External HTTP client | `up-fetch` with Zod response schemas |
| Date and period calculations | `date-fns` and `@date-fns/tz` |
| Financial calculations | `decimal.js` |
| Invoice template | Vue and HTML/CSS with A4 print styles |
| PDF generation | Playwright |
| PDF text extraction | `pdfjs-dist` (verify against the four samples) |
| Email | Nodemailer with configurable SMTP settings |
| Document storage | SQLite BLOBs in a separate documents table |
| Tests | Existing Vitest setup |

Proposed boundaries:

```text
app/                       Web views, components and composables
server/api/                API handlers
server/modules/invoices/   Invoice workflow and calculations
server/modules/imports/    Historical PDF import and review
server/modules/dashboard/  Financial reporting
server/integrations/       Solidtime and email clients
server/db/                 Drizzle table definitions and migrations
app/components/invoices/   Invoice UI and printable Vue document templates
server/templates/          PDF generation
shared/schemas/            Shared Zod validation schemas and types
test/                      Tests
compose.yaml               Application deployment
```

Use the invoice and work report templates for the web preview and PDF generation. Render both sections in one PDF. Keep Solidtime integration, PDF generation and email delivery independent of the invoice calculation logic. Plan a PDF import module for historical invoices and Junico documents, as described in [PDF import](pdf-import.md).

## Persistence

Initial tables cover invoices, clients, business settings, project rows, time entries and yearly counters. Milestone 2 adds the expenses table for imported Community Fee documents; import review state stays in the client and only approved data is stored. Store PDFs as binary data in a separate documents table and link invoices and expense records to their documents. Store durations as integer seconds. Use decimal arithmetic for financial calculations and an exact representation for persisted amounts.

Use server-only Drizzle schemas and migrations managed by NuxtHub. Keep shared Zod schemas for application validation. API handlers can use Drizzle directly for simple operations. Add domain services for business logic. Business and client data use Drizzle directly in the API handlers. Invoice creation, retrieval and editing use Drizzle with the related project rows and time entries.

Each invoice stores the settings and source data used to produce it and links to the application client. Clients have an independent ID and billing source. Solidtime-billed clients have an explicit Solidtime client ID mapping, one configurable hourly rate and VAT rate for all project rows. PDF-billed client data and tax treatment come from imported documents. Preserve the source of each invoice separately from the client's current billing source. Invoice sources are `solidtime`, `direct` (historical direct PDF), and `junico`. Imported invoices can have no work rows, hourly rate, or payment due date. Store the invoice and its detailed work report as one generated PDF linked to the invoice. Preserve the individual time entries and task names used for both sections. Record document generation and email delivery results so that retries can continue from a known state.

Maintain a counter for each issue year. Support manual initial sequence configuration and update counters when historical invoices are imported, according to the business rules.

Confirmed statuses: Draft, Finalized, Sent, Paid. Follow the [invoice lifecycle](invoice-business-rules.md#invoice-lifecycle) for permitted actions, permanent number allocation and corrections. Payment tracking records the date manually and derives the amount from the invoice and linked Junico fee according to the business rules.

## Solidtime integration

The user has a self-hosted Solidtime instance. Configure the API base URL (including `/api`), access token and organization ID through private Nuxt runtime configuration (`NUXT_SOLIDTIME_BASE_URL`, `NUXT_SOLIDTIME_API_TOKEN`, `NUXT_SOLIDTIME_ORGANIZATION_ID`). Use an explicit client ID mapping stored in each Solidtime-billed application's client record. Retrieve Solidtime clients for the client settings selector. Pass the selected client's mapped ID to time-entry requests.

Progress: API authentication, project and task lookup, and monthly billable time-entry import are verified against the live instance. The October time entries match the reference report duration. NuxtHub and SQLite are configured. Business data, clients and invoice persistence use SQLite. Monthly time-entry retrieval uses the stored Solidtime client mapping. Invoice drafts can be created, regenerated from Solidtime, deleted and finalized through the API. Finalization assigns the issue date, payment due date and next yearly invoice number in one transaction. The German invoice and detailed work report templates are integrated into the invoice preview. A4 printing has been verified with the reference layout, a longer invoice and seeded time entries. Playwright generates both sections in one PDF for issued Solidtime invoices. The internal print origin is configurable with `NUXT_PDF_RENDER_ORIGIN` (defaults to `http://localhost:3000`). Install the matching Chromium locally with `pnpm exec playwright install chromium`. Finalization assigns the invoice number before PDF generation, then stores the PDF and its invoice reference in a transaction. Failed generation can be retried with the same invoice number. Downloads retrieve the stored PDF. SMTP authentication is verified, and the send endpoint uses the stored PDF and records email delivery attempts. The invoice details page supports review and editing of the recipient, subject and message before sending the stored PDF. Yearly invoice number settings are available through the API and settings page. Sent invoices can be marked as paid with an actual payment date. All SMTP errors count as failed sends and allow retries while the invoice is finalized. Intentional resending is deferred. The complete monthly workflow passed the Milestone 1 checkpoint on 2026-12-22, including a retry after a simulated SMTP failure.

Verify access to the REST API, project and task data, and time entries. Generate the work report from the same saved time entries used for invoice calculations. Assign time entries to their start month and use their full recorded duration. Validate API responses and handle pagination and partial failures.

References:

- [Solidtime API specification](https://github.com/solidtime-io/solidtime/blob/main/openapi.json)

## Integration configuration

Configure external connection details through server-side environment variables. Email delivery uses Nodemailer with environment variables for SMTP host, port, TLS settings, authentication and sender details. Document the required variables in `.env.example` during implementation. The web settings are for business data, invoice data and individual client billing sources and mappings.

## Web views

Use English for all application interface text. Generate invoices and email content in German. The first release has no multilingual interface or language selection.

- Dashboard: show revenue (net invoice amounts), expenses, cash received (direct payments and Junico payouts), outstanding invoice amounts and recorded billable hours. Include a monthly revenue and expense chart, a revenue breakdown by client, and year, month and client filters. Group output VAT and confirmed deductible input VAT in a separate tax section. Keep the primary view focused on finances. Use invoice amounts for revenue and expenses, and payment dates for cash received. Preserve the distinction between an invoice amount and a Junico bank payout.
- Invoice history: list, filter, inspect and download previous invoices and documents. Support assisted import of historical PDFs, field extraction, review, corrections and bulk approval of valid documents as defined in the business rules.
- New invoice: select a Solidtime-billed client and month, import work through its mapped client ID, preview calculations, finalize and send.
- Settings: business details, clients, billing sources, Solidtime client mapping, rates and numbering. The Solidtime client selector obtains the available clients through the backend.

## Implementation milestones

The user approved the following order. Milestone 1 is complete and verified on 2026-12-22. Milestone 2 is next. Complete and review each milestone before starting the next one.

### Milestone 1 — Invoice automation (complete)

Verified in the checkpoint review: the full manual Beispiel monthly workflow from Solidtime import through draft review, finalization, PDF preview and download, email delivery with retry after a simulated SMTP failure, and payment tracking. The Docker deployment serves the application over the private Tailscale network with automatic certificate issuance, and database migrations run on container startup.

| Stage | Work | Acceptance criteria |
|---|---|---|
| 1 | Verify Solidtime integration | Import Beispiel work for a selected month and verify the exact recorded durations. |
| 2 | Persistence and settings | Configure SQLite and NuxtHub. Save and retrieve business and client settings, billing sources and explicit Solidtime client mappings. Verify that only Solidtime-billed clients can supply data for generated invoices. |
| 3 | Invoice drafts | Import projects and tasks, calculate amounts and save drafts. Verify number allocation and calendar boundaries. |
| 4 | Invoice template | Generate an A4 PDF that preserves the October Pages layout. Verify the layout with the reference and with additional project rows. |
| 5 | Work report | Render the detailed work report from saved time entries after the invoice in a single PDF. Store the PDF and verify the page order and totals. |
| 6 | Email | Show the final PDF, send it on user action and record delivery status. Verify retry after SMTP errors and prevent sending again after confirmed acceptance. |

Checkpoint: Complete the manual Beispiel monthly workflow from Solidtime import to email delivery, including database persistence, settings, PDF preview and generated document downloads. Verify the Docker deployment build and private-network configuration. Review with the user.

### Milestone 2 — Historical data (complete)

Extraction, the extract endpoint, the review view, approval, invoice and expense pages, PDF downloads and seed tasks are implemented. The checkpoint passed in an isolated test database on 2026-12-24: all four example PDFs were extracted, reviewed and approved; duplicate approval returned 409; the fee linked to its exempt income invoice; the 2026 direct counter updated to 10; and stored invoice and expense PDFs matched the original files. The exempt tax treatment text extraction was corrected to exclude the adjacent `Gesamt` label.

| Stage | Work | Acceptance criteria |
|---|---|---|
| 7 | Invoice history and PDF import | List invoices, inspect data, download stored documents and import multiple PDFs in one operation. Verify extraction with all four example PDFs, including taxable and exempt Junico income, related fee expense, and the direct invoice with its report. Support manual review, correction of financial data and confirmation of deductible input VAT with guidance. |

Checkpoint: Import the four example documents in a test environment, review the extracted fields, confirm duplicate prevention, fee linkage and yearly counter updates, and verify that the original PDFs are available. Review with the user.

### Milestone 3 — Financial dashboard (complete)

The reporting endpoint and dashboard page are implemented. The checkpoint passed in an isolated test database on 2026-12-24: metrics, monthly chart, client revenue, filters and tax totals matched the stored invoice, expense and payment records, including VAT-exempt Junico income and its linked fee. Payment-date cash received and outstanding invoices were verified, and the dashboard loaded in the browser with no errors.

| Stage | Work | Acceptance criteria |
|---|---|---|
| 8 | Dashboard | Show the confirmed financial metrics, charts and filters. Group VAT metrics in a separate tax section. Use payment dates for cash received and show outstanding invoices. |

Checkpoint: Verify the dashboard figures against invoice, expense and payment records, including VAT-exempt Junico income and linked fees. Review the completed first release with the user.

Run the relevant existing tests, lint, type checks and build after each stage. Verify the complete monthly process before release.

## Technical verification before and during implementation

- Verify Solidtime credentials, time-entry access, date boundaries and filters during integration verification.
- Verify that the application-generated work report uses the same saved time entries and exact durations as the invoice.
- Verify invoice fonts, print layout and pagination against the Pages and PDF examples on macOS and in the Docker image.
- Verify PDF text extraction on all four examples in the target runtime.
- Confirm the exact dependency versions and test the SMTP connection during the relevant milestone.

## Follow-up priorities

- Intentional resending of an already sent invoice is deferred. Download the stored PDF and send it manually when necessary.

- Cancellation and correction of issued invoices is deferred. The first release offers no such action, and the schema has no cancelled status. A cancelled status and a linked correction or cancellation record with its own document can be added when first needed.

- Automatic monthly invoice draft creation is an early follow-up after the first release. The initial workflow starts with a manual user action. Keep invoice creation logic reusable so a scheduler can call it later. Retain the review and explicit sending rules unless the user changes them.
- Future tax functions are outside the first release. Preserve the structured invoice data needed to plan them later.
