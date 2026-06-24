import { MongoClient, type Db } from 'mongodb'

const dbName = process.env.MONGODB_DB || 'laworld_blog'

// Cache the connection promise on `global` so dev HMR (and a single script run)
// reuse one pool instead of opening a new connection every time.
declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined
}

/**
 * Lazily create/return the client promise. Reads MONGODB_URI on first call (not
 * at import time) so importing this module never throws — pages can catch a
 * missing DB at query time, and `next build` works without credentials.
 */
function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    throw new Error('Missing MONGODB_URI environment variable (set it in .env.local)')
  }
  if (!global._mongoClientPromise) {
    // Cap the pool — shared/free Atlas clusters have a low connection limit.
    global._mongoClientPromise = new MongoClient(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 15000,
    }).connect()
  }
  return global._mongoClientPromise
}

export async function getDb(): Promise<Db> {
  const client = await getClientPromise()
  return client.db(dbName)
}

/** Close the pooled connection — used by the standalone pipeline script so it exits. */
export async function closeConnection(): Promise<void> {
  if (global._mongoClientPromise) {
    const client = await global._mongoClientPromise
    await client.close()
    global._mongoClientPromise = undefined
  }
}

export default getClientPromise
