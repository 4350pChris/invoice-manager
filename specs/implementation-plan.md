# Architecture and implementation plan

## Scope

Build a personal finance application that first automates the monthly invoice process. Later tax functions will use historical invoice data. See [invoice business rules](invoice-business-rules.md) for workflow and document requirements.

The repository already uses Nuxt 4, Vue 3, Nuxt UI 4, TypeScript, pnpm and Vitest. Keep this foundation.

## Confirmed deployment model

- During development, run Nuxt locally on macOS and MongoDB with Docker Compose.
- For deployment, use Docker Compose to run the complete application, including Nuxt and MongoDB.
- Include the Chromium runtime required for PDF generation in the application container. Use the same invoice template in both environments.
- Use persistent database storage and configuration supplied through environment variables in both environments.
- Deploy the application on the existing private Tailscale network, using the Solidtime deployment in `../infra-repo/solidtime/docker-compose.yml` as the reference. The existing Tailscale Traefik service discovers containers with the `tailscale=true` label on the external `tailscale-traefik_tailscale` Docker network and serves them over HTTPS.
- Connect the application to that external network and its private database network. Keep MongoDB on the private database network during deployment. Do not publish application or database ports to the public internet.
- The first release is a single-user application with no built-in authentication or user management. Access is restricted by the existing Tailscale deployment.
- Database and document backups are managed outside the application. The external backup process must include the MongoDB data and GridFS documents. The first release does not include backup or restore functions in the application or a backup service in Docker Compose.

## Proposed architecture and libraries

Use one Nuxt application with a Nitro backend. Keep business logic in backend modules and use API handlers for request validation and service calls. Keep UI logic in Vue components.

| Function | Proposed technology |
|---|---|
| Database | MongoDB with Docker Compose |
| Database access | Official `mongodb` driver |
| Validation | Zod |
| External HTTP client | `up-fetch` with Zod response schemas |
| Date and period calculations | `date-fns` and `@date-fns/tz` |
| Financial calculations | `decimal.js` |
| Invoice template | Vue and HTML/CSS with A4 print styles |
| PDF generation | Playwright |
| PDF merging | `pdf-lib` |
| PDF text extraction | `pdfjs-dist` (verify against the four samples) |
| Email | Nodemailer with configurable SMTP settings |
| Document storage | MongoDB GridFS |
| Tests | Existing Vitest setup |

Proposed boundaries:

```text
app/                       Web views, components and composables
server/api/                API handlers
server/modules/invoices/   Invoice workflow and calculations
server/modules/imports/    Historical PDF import and review
server/modules/dashboard/  Financial reporting
server/modules/settings/   Business and client settings
server/integrations/       Solidtime and email clients
server/database/           MongoDB access and repositories
server/templates/          Invoice template and PDF generation
shared/                    Shared types and validation schemas
test/                      Tests
compose.yaml               MongoDB deployment
```

Use the invoice template for the web preview and PDF generation. Keep Solidtime integration, PDF merging and email delivery independent of the invoice calculation logic. Plan a PDF import module for historical invoices and Junico documents, as described in [PDF import](pdf-import.md).

## Persistence

Initial collections: `invoices`, `clients`, `settings`, `counters`. Add expense documents and import review records in milestone 2. Store PDF documents in MongoDB GridFS. Store durations as integer seconds. Use decimal arithmetic for financial calculations and an exact representation for persisted amounts.

Use a small `defineModel` factory to associate Zod schemas with MongoDB collections and share basic data access and validation. API handlers can call models directly for simple operations. Add domain services or repositories when specific operations require business logic or specialized database queries.

Each invoice stores the settings and source data used to produce it and links to the application client. Clients have an independent ID and billing source. Solidtime-billed clients have an explicit Solidtime client ID mapping, one configurable hourly rate and VAT rate for all project rows. PDF-billed client data and tax treatment come from imported documents. Preserve the source of each invoice separately from the client's current billing source. Keep invoice, Solidtime report and combined PDF documents linked to the invoice. Record document generation and email delivery results so that retries can continue from a known state.

Maintain a counter for each issue year. Support manual initial sequence configuration and update counters when historical invoices are imported, according to the business rules.

Confirmed statuses: Draft, Finalized, Sent, Paid, Cancelled. Follow the [invoice lifecycle](invoice-business-rules.md#invoice-lifecycle) for permitted actions, permanent number allocation and corrections. Payment tracking records the date manually and derives the amount from the invoice and linked Junico fee according to the business rules.

## Solidtime integration

The user has a self-hosted Solidtime instance. Configure the API base URL (including `/api`), access token and organization ID through private Nuxt runtime configuration (`NUXT_SOLIDTIME_BASE_URL`, `NUXT_SOLIDTIME_API_TOKEN`, `NUXT_SOLIDTIME_ORGANIZATION_ID`). Use an explicit client ID mapping stored in each Solidtime-billed application's client record. Retrieve Solidtime clients for the client settings selector. Pass the selected client's mapped ID to the time-entry and report requests.

Progress: API authentication, project and task lookup, monthly billable time-entry import and Detailed Report PDF retrieval are verified against the live instance. The October reference report matches the expected period, duration and page count. Local MongoDB is running and authenticated on port 27017. Business and client settings are available, and monthly time-entry retrieval uses the stored Solidtime client mapping.

Verify access to the REST API, project and task data, time entries, and Detailed Report PDF export. Use the Reporting > Detailed report, matching `examples/direct-october.pdf`. Use the same client, billable-time and date filters for the invoice and the report. Assign time entries to their start month and use their full recorded duration. Validate API responses and handle pagination and partial failures.

References:

- [Solidtime reporting](https://www.solidtime.io/features/reporting/)
- [Solidtime API specification](https://github.com/solidtime-io/solidtime/blob/main/openapi.json)

## Integration configuration

Configure external connection details through server-side environment variables. Email delivery uses Nodemailer with environment variables for SMTP host, port, TLS settings, authentication and sender details. Document the required variables in `.env.example` during implementation. The web settings are for business data, invoice data and individual client billing sources and mappings.

## Web views

Use English for all application interface text. Generate invoices and email content in German. The first release has no multilingual interface or language selection.

- Dashboard: show revenue (net invoice amounts), expenses, cash received (direct payments and Junico payouts), outstanding invoice amounts and recorded billable hours. Include a monthly revenue and expense chart, a revenue breakdown by client, and year, month and client filters. Group output VAT and confirmed deductible input VAT in a separate tax section. Keep the primary view focused on finances. Use invoice amounts for revenue and expenses, and payment dates for cash received. Preserve the distinction between an invoice amount and a Junico bank payout.
- Invoice history: list, filter, inspect and download previous invoices and documents. Support assisted import of historical PDFs, field extraction, review, corrections and bulk approval of valid documents as defined in the business rules.
- New invoice: select a Solidtime-billed client and month, import work through its mapped client ID, edit activity descriptions, preview calculations, finalize and send.
- Settings: business details, clients, billing sources, Solidtime client mapping, rates and numbering. The Solidtime client selector obtains the available clients through the backend.

## Implementation milestones

The user approved the following order. All stages are pending. Complete and review each milestone before starting the next one.

### Milestone 1 — Invoice automation

| Stage | Work | Acceptance criteria |
|---|---|---|
| 1 | Verify Solidtime integration | Import Beispiel work for a selected month and obtain the matching Detailed Report PDF. |
| 2 | Persistence and settings | Start MongoDB with Docker Compose. Save and retrieve business and client settings, billing sources and explicit Solidtime client mappings. Verify that only Solidtime-billed clients can supply data for generated invoices. |
| 3 | Invoice drafts | Import projects and tasks, edit activity descriptions, calculate amounts and save drafts. Verify number allocation and calendar boundaries. |
| 4 | Invoice template | Generate an A4 PDF that preserves the October Pages layout. Verify the layout with the reference and with longer descriptions. |
| 5 | Report integration | Merge the finalized invoice and Solidtime report. Save all documents and verify the page order. |
| 6 | Email | Show the final PDF, send it on user action and record delivery status. Verify failure and duplicate-send handling. |

Checkpoint: Complete the manual Beispiel monthly workflow from Solidtime import to email delivery, including database persistence, settings, PDF preview and generated document downloads. Verify the Docker deployment build and private-network configuration. Review with the user.

### Milestone 2 — Historical data

| Stage | Work | Acceptance criteria |
|---|---|---|
| 7 | Invoice history and PDF import | List invoices, inspect data, download stored documents and import multiple PDFs in one operation. Verify extraction with all four example PDFs, including taxable and exempt Junico income, related fee expense, and the direct invoice with its report. Support manual review, correction of financial data and confirmation of deductible input VAT with guidance. |

Checkpoint: Import the four example documents in a test environment, review the extracted fields, confirm duplicate prevention, fee linkage and yearly counter updates, and verify that the original PDFs are available. Review with the user.

### Milestone 3 — Financial dashboard

| Stage | Work | Acceptance criteria |
|---|---|---|
| 8 | Dashboard | Show the confirmed financial metrics, charts and filters. Group VAT metrics in a separate tax section. Use payment dates for cash received and show outstanding invoices. |

Checkpoint: Verify the dashboard figures against invoice, expense and payment records, including VAT-exempt Junico income and linked fees. Review the completed first release with the user.

Run the relevant existing tests, lint, type checks and build after each stage. Verify the complete monthly process before release.

## Technical verification before and during implementation

- Verify Solidtime credentials and report access permissions during integration verification.
- Verify the Detailed Report export against the configured self-hosted instance, including date boundaries and filters.
- Verify invoice fonts, print layout and pagination against the Pages and PDF examples on macOS and in the Docker image.
- Verify PDF text extraction on all four examples in the target runtime.
- Confirm the exact dependency versions and test the SMTP connection during the relevant milestone.

## Follow-up priorities

- Automatic monthly invoice draft creation is an early follow-up after the first release. The initial workflow starts with a manual user action. Keep invoice creation logic reusable so a scheduler can call it later. Retain the review and explicit sending rules unless the user changes them.
- Future tax functions are outside the first release. Preserve the structured invoice data needed to plan them later.
