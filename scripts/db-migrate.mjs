// Standalone migration runner for the slim runtime image.
//
// Reuses @nuxthub/core's own migration logic (applyDatabaseMigrations /
// applyDatabaseQueries / createDrizzleClient), so the `_hub_migrations`
// bookkeeping is identical to `nuxt-db migrate` — an existing database is
// never re-migrated. What it skips is the `nuxt prepare` step that
// `nuxt-db` runs first, which is what forces the full nuxt module tree
// into the runtime image.
//
// The config mirrors hub.db in nuxt.config.ts (sqlite + libsql). The
// connection URL is resolved by createDrizzleClient from
// TURSO_DATABASE_URL / LIBSQL_URL / DATABASE_URL at runtime.
//
// The runtime image places this file in .output/server/, so its imports
// resolve from the traced .output/server/node_modules plus the extra
// packages the Dockerfile copies in (@nuxthub/core, pathe, unstorage…).
// If @nuxthub/core is upgraded, re-check its dist/db/lib sources: the
// bookkeeping must stay identical (see the version in the lockfile).
import { consola } from 'consola'
import { join } from 'pathe'
import { applyDatabaseMigrations, applyDatabaseQueries, createDrizzleClient } from '@nuxthub/core/db'

const cwd = process.cwd()

if (!process.env.LIBSQL_URL && !process.env.TURSO_DATABASE_URL && !process.env.DATABASE_URL) {
  consola.error('No database URL set. Set LIBSQL_URL (e.g. file:/data/invoice-manager.db).')
  process.exit(1)
}

const hub = {
  dir: '.data',
  db: {
    dialect: 'sqlite',
    driver: 'libsql',
    connection: {},
  },
}

consola.info('Applying database migrations...')
const db = await createDrizzleClient(hub.db, join(cwd, hub.dir))
const migrationsApplied = await applyDatabaseMigrations(hub, db)
if (migrationsApplied === false) {
  process.exit(1)
}
const queriesApplied = await applyDatabaseQueries(hub, db)
if (queriesApplied === false) {
  process.exit(1)
}
await db.$client?.end?.()
