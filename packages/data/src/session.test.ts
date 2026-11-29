import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createClient, processLock } from '@supabase/supabase-js'
import { configurePantryData, getSupabase } from './config'
import { setAppActive } from './session'
import { memoryStorage } from './testing.testutil'
import { randomUUID } from 'node:crypto'

const LOCK_WARNING = /acquisition timed out/

// A client set up the way the phone app sets it up: async storage, the
// process lock, auto refresh on. Fetch always fails, so nothing reaches the
// network.
function phoneClient() {
  const saved = new Map<string, string>()
  return createClient('https://example.supabase.co', 'sb_publishable_test', {
    global: { fetch: () => Promise.reject(new Error('no network in tests')) },
    auth: {
      storage: {
        getItem: async (key) => saved.get(key) ?? null,
        setItem: async (key, value) => void saved.set(key, value),
        removeItem: async (key) => void saved.delete(key),
      },
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      lock: processLock,
    },
  })
}

describe('phone auth setup', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('logs no lock timeout warnings during startup and auto refresh', async () => {
    // supabase-js before 2.119 never cleared processLock's timeout timer, so
    // every auth call logged a false "acquisition timed out" warning on the
    // phone. This guards against that coming back.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const client = phoneClient()
    void client.auth.startAutoRefresh()
    await client.auth.getSession()
    await vi.advanceTimersByTimeAsync(70_000)
    await client.auth.stopAutoRefresh()
    const warnings = warn.mock.calls.map((call) => String(call[0])).filter((text) => LOCK_WARNING.test(text))
    warn.mockRestore()
    expect(warnings).toEqual([])
  })

  it('setAppActive(false) at startup leaves token refresh stopped after supabase-js finishes loading', async () => {
    configurePantryData({
      storage: memoryStorage(),
      newId: randomUUID,
      supabaseClient: phoneClient() as never,
    })
    const auth = getSupabase().auth as unknown as { autoRefreshTicker: unknown; initialize(): Promise<unknown> }
    setAppActive(false)
    await auth.initialize()
    await vi.advanceTimersByTimeAsync(10)
    expect(auth.autoRefreshTicker).toBeNull()

    setAppActive(true)
    await vi.advanceTimersByTimeAsync(10)
    expect(auth.autoRefreshTicker).not.toBeNull()
    await getSupabase().auth.stopAutoRefresh()
  })
})
