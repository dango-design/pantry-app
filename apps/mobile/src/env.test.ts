import { afterEach, describe, expect, it, vi } from 'vitest'

// env.ts reads expo-constants once, when it loads. Each test sets `extra`, then loads a fresh copy.
const constants = vi.hoisted(() => ({ expoConfig: { extra: {} as Record<string, unknown> } as { extra?: Record<string, unknown> } | null }))
vi.mock('expo-constants', () => ({ default: constants }))

async function loadEnv(extra: Record<string, unknown> | undefined) {
  constants.expoConfig = extra === undefined ? null : { extra }
  vi.resetModules()
  return (await import('./env')).env
}

afterEach(() => {
  constants.expoConfig = { extra: {} }
})

describe('env', () => {
  it('reads the settings app.config.ts passed through extra, trimmed', async () => {
    const env = await loadEnv({
      supabaseUrl: ' https://abc.supabase.co ',
      supabaseKey: 'sb_publishable_123',
      webUrl: 'https://pantry.example.com',
      offContactEmail: 'team@example.com',
    })
    expect(env).toEqual({
      supabaseUrl: 'https://abc.supabase.co',
      supabaseKey: 'sb_publishable_123',
      webUrl: 'https://pantry.example.com',
      offContactEmail: 'team@example.com',
    })
  })

  it('drops trailing slashes from the web URL', async () => {
    const env = await loadEnv({ webUrl: 'https://pantry.example.com///' })
    expect(env.webUrl).toBe('https://pantry.example.com')
  })

  it('treats blank and non-string values as missing (demo mode)', async () => {
    const env = await loadEnv({ supabaseUrl: '   ', supabaseKey: 42, webUrl: null })
    expect(env.supabaseUrl).toBeUndefined()
    expect(env.supabaseKey).toBeUndefined()
    expect(env.webUrl).toBeUndefined()
    expect(env.offContactEmail).toBeUndefined()
  })

  it('copes with no Expo config at all', async () => {
    const env = await loadEnv(undefined)
    expect(env).toEqual({ supabaseUrl: undefined, supabaseKey: undefined, webUrl: undefined, offContactEmail: undefined })
  })
})
