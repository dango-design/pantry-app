import { beforeAll, describe, expect, it } from 'vitest'
import { createUser, env, type TestUser } from './helpers'

// The AI functions spend OpenAI credit, so they must refuse anyone who is not
// signed in. The platform's verify_jwt check lets the public keys through, so
// each function calls requireUser() (supabase/functions/_shared/requireUser.ts).
// The local stack serves the functions from supabase/functions.
//
// No OpenAI key is set locally, so a request that gets past the sign-in check
// stops at "OpenAI API key not configured". That shows the check let it in.

const AI_FUNCTIONS = ['pantry-process-image', 'pantry-process-receipt', 'pantry-import-recipe', 'pantry-suggest-recipes']

let user: TestUser

beforeAll(async () => {
  user = await createUser()
})

function call(fn: string, headers: Record<string, string>) {
  return fetch(`${env.functionsUrl}/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({}),
  })
}

describe.each(AI_FUNCTIONS)('%s', (fn) => {
  it('refuses a request with no token', async () => {
    const res = await call(fn, { apikey: env.publishableKey })
    expect(res.status).toBe(401)
  })

  it('refuses the publishable key as the token', async () => {
    const res = await call(fn, { apikey: env.publishableKey, Authorization: `Bearer ${env.publishableKey}` })
    expect(res.status).toBe(401)
  })

  it('refuses the legacy anon key as the token', async () => {
    const res = await call(fn, { apikey: env.anonKey, Authorization: `Bearer ${env.anonKey}` })
    expect(res.status).toBe(401)
  })

  it('lets a signed-in user through', async () => {
    const res = await call(fn, { apikey: env.publishableKey, Authorization: `Bearer ${user.accessToken}` })
    const body = await res.text()
    expect(res.status, body).not.toBe(401)
    // A 503 BOOT_ERROR means the function failed to start (syntax error, bad import)
    expect(body).not.toContain('BOOT_ERROR')
  })
})

describe('pantry-barcode-lookup', () => {
  it('starts and answers a preflight request', async () => {
    const res = await fetch(`${env.functionsUrl}/pantry-barcode-lookup`, {
      method: 'OPTIONS',
      headers: { apikey: env.publishableKey, Authorization: `Bearer ${env.publishableKey}` },
    })
    const body = await res.text()
    expect(body).not.toContain('BOOT_ERROR')
    expect(res.status, body).toBe(200)
  })
})
