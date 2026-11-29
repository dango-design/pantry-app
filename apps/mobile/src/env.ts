// Settings that app.config.ts reads from the environment at start-up and
// passes through `extra`. See app.config.ts and README.md for where they come from.

import Constants from 'expo-constants'

interface Extra {
  supabaseUrl?: string
  supabaseKey?: string
  webUrl?: string
  offContactEmail?: string
}

const extra = (Constants.expoConfig?.extra ?? {}) as Extra

/** A string with something in it, or undefined. */
function value(input: unknown): string | undefined {
  return typeof input === 'string' && input.trim() ? input.trim() : undefined
}

export const env = {
  /** Supabase project URL. Missing: demo mode only. */
  supabaseUrl: value(extra.supabaseUrl),
  /** Supabase publishable key (sb_publishable_...). Missing: demo mode only. */
  supabaseKey: value(extra.supabaseKey),
  /** The deployed web app, without a trailing slash. Email links point there. Missing: Supabase's own default. */
  webUrl: value(extra.webUrl)?.replace(/\/+$/, ''),
  /** Contact address sent to Open Food Facts with barcode lookups. */
  offContactEmail: value(extra.offContactEmail),
}
