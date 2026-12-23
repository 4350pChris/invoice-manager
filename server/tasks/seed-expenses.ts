import { db } from '@nuxthub/db'
import { eq } from 'drizzle-orm'
import { documents } from '#server/db/schema/documents'
import { expenses } from '#server/db/schema/expenses'
import { invoices } from '#server/db/schema/invoices'

const demoPdf = Buffer.from(
  '255044462D312E340A312030206F626A0A3C3C202F54797065202F436174616C6F67202F5061676573203220302052203E3E0A656E646F626A0A322030206F626A0A3C3C202F54797065202F5061676573202F4B696473205B33203020525D202F436F756E742031203E3E0A656E646F626A0A332030206F626A0A3C3C202F54797065202F50616765202F506172656E74203220302052202F4D65646961426F78205B30203020333030203134345D202F436F6E74656E7473203420302052202F5265736F7572636573203C3C202F466F6E74203C3C202F4631203520302052203E3E203E3E203E3E0A656E646F626A0A342030206F626A0A3C3C202F4C656E677468203533203E3E0A73747265616D0A4254202F463120313220546620323020313030205464202844656D6F20436F6D6D756E69747920466565205044462920546A2045540A656E6473747265616D0A656E646F626A0A352030206F626A0A3C3C202F54797065202F466F6E74202F53756274797065202F5479706531202F42617365466F6E74202F48656C766574696361203E3E0A656E646F626A0A787265660A3020360A303030303030303030302036353533352066200A30303030303030303039203030303030206E200A30303030303030303538203030303030206E200A30303030303030313135203030303030206E200A30303030303030323431203030303030206E200A30303030303030333434203030303030206E200A747261696C65720A3C3C202F53697A652036202F526F6F74203120302052203E3E0A7374617274787265660A3431340A2525454F460A',
  'hex'
)

const demoExpenses = [
  {
    invoiceNumber: 'DEMO-FEE-0001',
    relatedInvoiceNumber: '9003/2026',
    issueDate: '2026-08-03',
    year: 2026,
    month: 7,
    feeBaseCents: 219000,
    feePercent: 10,
    netAmountCents: 21900,
    vatAmountCents: 4161,
    grossAmountCents: 26061,
    documentFilename: 'DEMO-community-fee-1.pdf'
  },
  {
    invoiceNumber: 'DEMO-FEE-0002',
    relatedInvoiceNumber: '9005/2026',
    issueDate: '2026-10-01',
    year: 2026,
    month: 9,
    feeBaseCents: 180000,
    feePercent: 10,
    netAmountCents: 18000,
    vatAmountCents: 3420,
    grossAmountCents: 21420,
    documentFilename: 'DEMO-community-fee-2.pdf'
  },
  {
    invoiceNumber: 'DEMO-FEE-0003',
    relatedInvoiceNumber: 'DEMO-JU-0001',
    issueDate: '2026-12-01',
    year: 2026,
    month: 11,
    feeBaseCents: 56000,
    feePercent: 10,
    netAmountCents: 5600,
    vatAmountCents: 1064,
    grossAmountCents: 6664,
    documentFilename: null
  }
]

async function getOrCreateDocument(filename: string) {
  const existing = await db.select({ id: documents.id }).from(documents)
    .where(eq(documents.filename, filename)).get()
  if (existing) {
    return existing.id
  }
  const inserted = await db.insert(documents).values({
    filename,
    data: demoPdf
  }).returning({ id: documents.id }).get()
  return inserted.id
}

export default defineTask({
  meta: {
    name: 'seed-expenses',
    description: 'Seed demo Community Fee expenses'
  },
  async run() {
    let insertedCount = 0

    for (const demo of demoExpenses) {
      const existing = await db.select({ id: expenses.id }).from(expenses)
        .where(eq(expenses.invoiceNumber, demo.invoiceNumber)).get()
      if (existing) {
        continue
      }

      const relatedInvoice = await db.select({ id: invoices.id }).from(invoices)
        .where(eq(invoices.number, demo.relatedInvoiceNumber)).get()
      const documentId = demo.documentFilename
        ? await getOrCreateDocument(demo.documentFilename)
        : null

      await db.insert(expenses).values({
        documentId,
        invoiceNumber: demo.invoiceNumber,
        relatedInvoiceId: relatedInvoice?.id ?? null,
        relatedInvoiceNumber: demo.relatedInvoiceNumber,
        issueDate: demo.issueDate,
        year: demo.year,
        month: demo.month,
        feeBaseCents: demo.feeBaseCents,
        feePercent: demo.feePercent,
        netAmountCents: demo.netAmountCents,
        vatAmountCents: demo.vatAmountCents,
        grossAmountCents: demo.grossAmountCents
      })
      insertedCount += 1
    }

    return { result: `Seeded ${insertedCount} demo expenses` }
  }
})
