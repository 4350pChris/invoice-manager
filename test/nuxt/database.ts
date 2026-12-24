import { createClient } from '@libsql/client'
import { readFileSync, readdirSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { db } from '@nuxthub/db'
import { business } from '../../server/db/schema/business'
import { clients } from '../../server/db/schema/clients'

export const exampleAddress = {
  street: 'Example Street 1',
  postalCode: '12345',
  city: 'Example City',
  country: 'Germany'
}

export const exampleAddressText = 'Example Street 1\n12345 Example City\nGermany'

export interface TestDatabase {
  url: string
  cleanup: () => Promise<void>
}

/**
 * Creates an isolated temporary SQLite database for one test file, applies
 * the squashed initial migration and seeds the business settings.
 *
 * The generated @nuxthub/db client reads LIBSQL_URL (or TURSO_DATABASE_URL /
 * DATABASE_URL) lazily at its first property access and then caches the
 * connection in a module-level singleton. The package is externalized, so
 * that cache survives module resets inside a worker process. Each test file
 * therefore gets its own database, and LIBSQL_URL must point at it before
 * the first query. A second nuxt test file in the same worker would reuse
 * the first bound client — this project keeps a single nuxt test file.
 */
export async function createTestDatabase(): Promise<TestDatabase> {
  // Remove leftover databases from previous runs; hooks may not have fired.
  for (const leftover of readdirSync(tmpdir())) {
    if (leftover.startsWith('invoice-manager-test-')) {
      await rm(join(tmpdir(), leftover), { recursive: true, force: true })
    }
  }

  const dir = await mkdtemp(join(tmpdir(), 'invoice-manager-test-'))
  const url = `file:${join(dir, 'test.db')}`
  process.env.LIBSQL_URL = url

  const client = createClient({ url })
  // Apply every migration in order; the schema files stay small squashed
  // releases, so no statement ordering can be assumed.
  const migrationDir = join(process.cwd(), 'server/db/migrations/sqlite')
  for (const file of readdirSync(migrationDir).filter(name => name.endsWith('.sql')).sort()) {
    const migration = readFileSync(join(migrationDir, file), 'utf8')
    for (const statement of migration.split('--> statement-breakpoint')) {
      const trimmed = statement.trim()
      if (trimmed) {
        await client.execute(trimmed)
      }
    }
  }
  client.close()

  await db.insert(business).values({
    name: 'Example Business',
    address: exampleAddress,
    phone: '000 0000000',
    email: 'business@example.com',
    taxNumber: '000/000/00000',
    bankName: 'Example Bank',
    iban: 'DE00 0000 0000 0000 0000 00',
    bic: 'EXAMPLEXXX',
    issueLocation: 'Example City',
    paymentTermDays: 30
  })

  return {
    url,
    cleanup: () => rm(dirname(url), { recursive: true, force: true })
  }
}

export async function seedClient(name: string): Promise<number> {
  const inserted = await db.insert(clients).values({
    name,
    address: exampleAddress,
    billingSource: 'pdf'
  }).returning({ id: clients.id }).all()
  const row = inserted[0]
  if (!row) {
    throw new Error('Seeding the client failed')
  }
  return row.id
}
