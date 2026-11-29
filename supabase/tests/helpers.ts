import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import postgres from 'postgres'
import { afterAll, expect, inject } from 'vitest'

// Helpers for the database tests. Each test makes its own users, so tests do
// not depend on each other and can run in parallel.

export const env = inject('supabase')

// supabase-js clients for the `pantry` schema, without generated types
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type PantryClient = SupabaseClient<any, 'pantry', 'pantry', any, any>

const clientOptions = {
  db: { schema: 'pantry' },
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const

/** A client with the secret key. Bypasses row-level security: use it only to set up or check data. */
export function adminClient(): PantryClient {
  return createClient(env.apiUrl, env.secretKey, clientOptions)
}

/** A client with the publishable key and nobody signed in. */
export function anonClient(): PantryClient {
  return createClient(env.apiUrl, env.publishableKey, clientOptions)
}

export interface TestUser {
  id: string
  email: string
  accessToken: string
  /** Signed in as this user, with the publishable key, like the app */
  client: PantryClient
  /** Set when the user was created with `setup` (the default) */
  householdId: string
}

/**
 * Creates a confirmed user, signs them in, and (unless `setup: false`) calls
 * ensure_user_setup() the way the app does after sign-in.
 */
export async function createUser(opts: { displayName?: string; setup?: boolean } = {}): Promise<TestUser> {
  const email = `user-${randomUUID()}@example.test`
  const password = `pw-${randomUUID()}`
  const { data: created, error: createError } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: opts.displayName === undefined ? {} : { display_name: opts.displayName },
  })
  if (createError) throw createError

  const client = anonClient()
  const { data: signedIn, error: signInError } = await client.auth.signInWithPassword({ email, password })
  if (signInError) throw signInError

  let householdId = ''
  if (opts.setup !== false) {
    const { data, error } = await client.rpc('ensure_user_setup')
    if (error) throw error
    householdId = data
  }

  return { id: created.user.id, email, accessToken: signedIn.session.access_token, client, householdId }
}

/** Adds a food item to the user's household as that user. */
export async function addFoodItem(user: TestUser, name = 'Milk') {
  const { data, error } = await user.client
    .from('food_items')
    .insert({
      household_id: user.householdId,
      name,
      category: 'dairy',
      quantity: 1,
      quantity_unit: 'count',
      original_quantity: 1,
      storage_location: 'refrigerator',
      expiration_date: '2099-01-01',
      expiration_source: 'manual',
      added_by: user.id,
      added_via: 'manual',
    })
    .select()
    .single()
  if (error) throw error
  return data as { id: string; household_id: string; name: string }
}

/** The household's invite code, read as its owner or a member. */
export async function inviteCode(user: TestUser): Promise<string> {
  const { data, error } = await user.client.from('households').select('invite_code').eq('id', user.householdId).single()
  if (error) throw error
  return data.invite_code
}

/** Makes `joiner` join `owner`'s household with its invite code. Returns the joiner's membership row id. */
export async function joinHousehold(joiner: TestUser, owner: TestUser): Promise<string> {
  const { error } = await joiner.client.rpc('join_household_by_invite', { p_invite_code: await inviteCode(owner) })
  if (error) throw error
  joiner.householdId = owner.householdId
  return memberId(joiner)
}

/** The id of the user's row in household_members. */
export async function memberId(user: TestUser): Promise<string> {
  const { data, error } = await adminClient().from('household_members').select('id').eq('user_id', user.id).single()
  if (error) throw error
  return data.id
}

/** Expects a request refused by row-level security or a missing grant (Postgres 42501). */
export function expectDenied(result: { error: { code?: string } | null }) {
  expect(result.error, 'expected the request to be refused').not.toBeNull()
  expect(result.error?.code).toBe('42501')
}

/** Expects a function call to fail with an exception whose message contains `message`. */
export function expectRaises(result: { error: { message?: string } | null }, message: string) {
  expect(result.error, `expected an error containing "${message}"`).not.toBeNull()
  expect(result.error?.message).toContain(message)
}

/**
 * A direct Postgres connection as the `postgres` superuser, for checks on the
 * catalog. It closes after the test file.
 */
export function directSql() {
  const sql = postgres(env.dbUrl, { max: 2, onnotice: () => {} })
  afterAll(() => sql.end())
  return sql
}
