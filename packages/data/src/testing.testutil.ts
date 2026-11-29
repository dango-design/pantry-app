// Helpers for tests in this package. Not exported from the package.

import { randomUUID } from 'node:crypto'
import { configurePantryData, type KeyValueStorage } from './config'
import { whenPantryDataReady } from './session'

/** An in-memory KeyValueStorage. `saved` is the map behind it. */
export function memoryStorage(saved = new Map<string, string>()): KeyValueStorage & { saved: Map<string, string> } {
  return {
    saved,
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => void saved.set(key, value),
    removeItem: (key) => void saved.delete(key),
  }
}

/** Configures the package for a test: memory storage, Node's uuid, no Supabase unless a client is passed. */
export async function configureForTest(options: { storage?: KeyValueStorage; supabaseClient?: unknown } = {}) {
  const storage = options.storage ?? memoryStorage()
  configurePantryData({
    storage,
    newId: randomUUID,
    supabaseClient: options.supabaseClient as never,
  })
  await whenPantryDataReady()
  return storage
}
