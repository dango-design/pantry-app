import { configurePantryData, type KeyValueStorage } from '@pantry/data'

// localStorage can throw (Safari private mode, storage full, blocked by
// settings). A failed save should not break the page, so errors are logged.
const browserStorage: KeyValueStorage = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value)
    } catch (error) {
      console.warn(`Could not save ${key} in this browser:`, error)
    }
  },
  removeItem: (key) => {
    try {
      window.localStorage.removeItem(key)
    } catch {
      // Nothing to do
    }
  },
}

/**
 * Sets up @pantry/data for the browser. Call once before rendering.
 * Without VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY the app runs in
 * demo mode only.
 */
export function configureWebData(): void {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  // The publishable key (sb_publishable_...). It is safe to ship in the
  // browser: it only reaches what row-level security allows. Do not use the
  // legacy anon key, which Supabase is retiring in early 2027.
  const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!supabaseUrl || !supabaseKey) {
    console.warn(
      'Supabase credentials not found. Running in demo mode with local data.\n' +
        'To sign in and sync, set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.'
    )
  }

  configurePantryData({
    supabaseUrl,
    supabaseKey,
    storage: browserStorage,
    authStorage: browserStorage,
    newId: () => crypto.randomUUID(),
    // Keep the trailing slash: the allowed redirect is "<origin>/**", which
    // does not match the bare origin, and Supabase then silently uses the
    // other app's Site URL.
    emailRedirectTo: `${window.location.origin}/`,
    passwordResetRedirectTo: `${window.location.origin}/reset-password`,
    detectSessionInUrl: true,
    offContactEmail: import.meta.env.VITE_OFF_CONTACT_EMAIL,
  })
}
