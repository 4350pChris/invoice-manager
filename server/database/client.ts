import { type Db, MongoClient } from 'mongodb'

let client: MongoClient | undefined
let database: Db | undefined

export async function getDatabase() {
  if (database) {
    return database
  }

  const { uri } = useRuntimeConfig().mongodb

  if (!uri) {
    throw new Error('MongoDB URI is missing')
  }

  client ??= new MongoClient(uri)
  await client.connect()

  database ??= client.db()
  return database
}

export async function closeDatabase() {
  await client?.close()
  client = undefined
  database = undefined
}
