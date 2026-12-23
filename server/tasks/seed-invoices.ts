import { db } from '@nuxthub/db'
import { and, eq } from 'drizzle-orm'
import { clients } from '#server/db/schema/clients'
import { invoiceRows, invoiceTimeEntries, invoices } from '#server/db/schema/invoices'

const demoClientName = 'Demo client (UI test)'
const demoAddress = {
  street: 'Example Street 1',
  postalCode: '12345',
  city: 'Berlin',
  country: 'Germany'
}

const businessSnapshot = {
  name: 'Demo business',
  address: demoAddress,
  phone: '030 000000',
  email: 'business@example.com',
  taxNumber: 'DEMO',
  bankName: 'Example Bank',
  iban: 'DE00000000000000000000',
  bic: 'DEMOXXXX',
  issueLocation: 'Berlin',
  paymentTermDays: 30
}

const clientSnapshot = {
  name: demoClientName,
  address: demoAddress,
  solidtimeClientId: '00000000-0000-4000-8000-000000000001',
  invoiceRecipientEmail: 'client@example.com'
}

const demoInvoices = [
  { year: 2025, month: 12, status: 'paid', number: '9001/2026', issueDate: '2026-01-03', paymentDueDate: '2026-02-02', paymentDate: '2026-01-25', hours: 8 },
  { year: 2026, month: 7, status: 'paid', number: '9003/2026', issueDate: '2026-08-03', paymentDueDate: '2026-09-02', paymentDate: '2026-08-20', hours: 14 },
  { year: 2026, month: 8, status: 'sent', number: '9004/2026', issueDate: '2026-09-01', paymentDueDate: '2026-10-01', paymentDate: null, hours: 12 },
  { year: 2026, month: 9, status: 'finalized', number: '9005/2026', issueDate: '2026-10-01', paymentDueDate: '2026-10-31', paymentDate: null, hours: 10 },
  { year: 2026, month: 10, status: 'draft', number: null, issueDate: null, paymentDueDate: null, paymentDate: null, hours: 16 },
  { year: 2026, month: 11, status: 'draft', number: null, issueDate: null, paymentDueDate: null, paymentDate: null, hours: 6 }
] as const

const projects = [
  { projectId: '00000000-0000-4000-8000-000000000002', projectName: 'Backend' },
  { projectId: '00000000-0000-4000-8000-000000000003', projectName: 'Frontend' }
] as const

function pad(value: number, length: number) {
  return String(value).padStart(length, '0')
}

export default defineTask({
  meta: {
    name: 'seed-invoices',
    description: 'Seed demo clients and invoices'
  },
  async run() {
    return db.transaction(async (tx) => {
      let client = await tx.select().from(clients)
        .where(eq(clients.name, demoClientName)).get()

      if (!client) {
        client = await tx.insert(clients).values({
          name: demoClientName,
          address: demoAddress,
          billingSource: 'pdf'
        }).returning().get()
      }

      if (client.billingSource !== 'pdf') {
        return { result: 'Demo client exists with a different billing source' }
      }

      let insertedCount = 0
      for (const demo of demoInvoices) {
        const existing = await tx.select({ id: invoices.id }).from(invoices)
          .where(and(
            eq(invoices.clientId, client.id),
            eq(invoices.year, demo.year),
            eq(invoices.month, demo.month)
          )).get()
        if (existing) {
          continue
        }

        const netAmountCents = demo.hours * 4000
        const vatAmountCents = Math.round(netAmountCents * 0.19)
        await tx.insert(invoices).values({
          source: 'solidtime',
          clientId: client.id,
          business: businessSnapshot,
          client: clientSnapshot,
          currency: 'EUR',
          hourlyRateCents: 4000,
          vatRateBasisPoints: 1900,
          netAmountCents,
          vatAmountCents,
          grossAmountCents: netAmountCents + vatAmountCents,
          year: demo.year,
          month: demo.month,
          status: demo.status,
          number: demo.number,
          issueDate: demo.issueDate,
          paymentDueDate: demo.paymentDueDate,
          paymentDate: demo.paymentDate
        })
        insertedCount += 1
      }

      const clientInvoices = await tx.select().from(invoices)
        .where(eq(invoices.clientId, client.id))

      for (const invoice of clientInvoices) {
        if (invoice.hourlyRateCents === null) {
          continue
        }
        const halfHours = invoice.netAmountCents / invoice.hourlyRateCents / 2
        for (const project of projects) {
          const durationSeconds = halfHours * 3600
          await tx.insert(invoiceRows).values({
            invoiceId: invoice.id,
            projectId: project.projectId,
            projectName: project.projectName,
            durationSeconds,
            durationMinutes: halfHours * 60,
            netAmountCents: invoice.netAmountCents / 2
          }).onConflictDoNothing()

          const startedAt = `${pad(invoice.year, 4)}-${pad(invoice.month, 2)}-${pad(project.projectName === 'Backend' ? 10 : 11, 2)}T09:00:00Z`
          const endedAt = new Date(Date.parse(startedAt) + durationSeconds * 1000)
            .toISOString().replace('.000Z', 'Z')
          await tx.insert(invoiceTimeEntries).values({
            invoiceId: invoice.id,
            projectId: project.projectId,
            id: `00000000-0000-4000-8000-${pad(invoice.id * 10 + (project.projectName === 'Backend' ? 2 : 3), 12)}`,
            start: startedAt,
            end: endedAt,
            durationSeconds,
            taskId: null,
            taskName: project.projectName === 'Backend' ? 'API development' : 'UI implementation',
            description: 'Sample time entry'
          }).onConflictDoNothing()
        }
      }

      return { result: `Seeded ${insertedCount} demo invoices` }
    })
  }
})
