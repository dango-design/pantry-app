// One setup call at app start. Everything that differs between the web app
// and the phone app comes in here: where to save data, how to make ids, and
// which URLs Supabase should send people back to.

import { createClient, processLock, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@pantry/core/database'
import { setIdGenerator } from './ids'

/**
 * Key/value storage. Each method may return a value or a promise, so both
 * window.localStorage (sync) and AsyncStorage (async) fit.
 */
export interface KeyValueStorage {
  getItem(key: string): string | null | Promise<string | null>
  setItem(key: string, value: string): void | Promise<void>
  removeItem(key: string): void | Promise<void>
}

export interface PantryDataConfig {
  /** The Supabase project URL. Empty or missing: demo mode only, nothing talks to Supabase. */
  supabaseUrl?: string
  /** The publishable key (sb_publishable_...). Never a secret key. */
  supabaseKey?: string
  /** Where the stores, the cloud cache and the sync outbox are saved. */
  storage: KeyValueStorage
  /** Where Supabase keeps the sign-in session. Defaults to `storage`. */
  authStorage?: KeyValueStorage
  /** Returns a new uuid v4. Every record the app creates gets its id from here. */
  newId: () => string
  /** Where the sign-up confirmation link sends people. Web: `${origin}/`. Must match an allowed redirect URL. */
  emailRedirectTo?: string
  /** Where the password reset link sends people. Web: `${origin}/reset-password`. */
  passwordResetRedirectTo?: string
  /** Read a session from the URL after an email link. True on web, false (the default) on mobile. */
  detectSessionInUrl?: boolean
  /**
   * Use an in-process lock for the auth session instead of the browser's
   * navigator.locks. Set it on React Native, which has no navigator.locks.
   * This is supabase-js's own processLock.
   */
  useProcessLock?: boolean
  /** Contact address sent to Open Food Facts with each barcode lookup, as their API asks. */
  offContactEmail?: string
  /** A ready-made client to use instead of creating one. For tests. */
  supabaseClient?: SupabaseClient<Database, 'pantry'>
}

/** The schema every pantry table and function lives in. The other app in the project owns `public`. */
export const DB_SCHEMA = 'pantry'

export type PantrySupabaseClient = SupabaseClient<Database, typeof DB_SCHEMA>

let config: PantryDataConfig | null = null
let client: PantrySupabaseClient | null = null
const configuredListeners: Array<() => void> = []

/**
 * Sets up the package. Call it once, before the first render. Calling it
 * again replaces the configuration (tests do this).
 */
export function configurePantryData(next: PantryDataConfig): void {
  config = next
  setIdGenerator(next.newId)
  client = next.supabaseClient ?? createPantryClient(next)
  for (const listener of configuredListeners) listener()
}

function createPantryClient(c: PantryDataConfig): PantrySupabaseClient | null {
  if (!c.supabaseUrl || !c.supabaseKey) return null
  return createClient<Database, typeof DB_SCHEMA>(c.supabaseUrl, c.supabaseKey, {
    db: { schema: DB_SCHEMA },
    auth: {
      storage: c.authStorage ?? c.storage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: c.detectSessionInUrl ?? false,
      ...(c.useProcessLock ? { lock: processLock } : {}),
    },
  })
}

/** Runs `listener` each time configurePantryData is called. Internal. */
export function onConfigured(listener: () => void): void {
  configuredListeners.push(listener)
}

export function getConfig(): PantryDataConfig | null {
  return config
}

/** The configured storage, or null before configurePantryData. */
export function getStorage(): KeyValueStorage | null {
  return config?.storage ?? null
}

/** True when a Supabase URL and key were given, so sign-in and sync can work. */
export function isCloudConfigured(): boolean {
  return client !== null
}

/** The Supabase client, or null in demo-only setups. */
export function getSupabaseOrNull(): PantrySupabaseClient | null {
  return client
}

/** The Supabase client. Throws when Supabase is not configured. */
export function getSupabase(): PantrySupabaseClient {
  if (!client) {
    throw new Error('Supabase is not configured. Pass supabaseUrl and supabaseKey to configurePantryData.')
  }
  return client
}
