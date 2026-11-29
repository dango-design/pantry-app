import { describe, expect, it } from 'vitest'
import { adminClient, anonClient, createUser, expectDenied, joinHousehold, memberId } from './helpers'

// pantry.ensure_user_setup() replaces a sign-up trigger. The app calls it
// after every sign-in. See src/contexts/AuthContext.tsx.

describe('ensure_user_setup()', () => {
  it('gives a new user a profile, a household they own and a default shopping list', async () => {
    const user = await createUser({ displayName: 'Sam' })
    const admin = adminClient()

    const { data: profile } = await admin.from('user_profiles').select('display_name').eq('id', user.id).single()
    expect(profile?.display_name).toBe('Sam')

    const { data: household } = await admin.from('households').select('name, owner_id, invite_code').eq('id', user.householdId).single()
    expect(household).toMatchObject({ name: "Sam's Household", owner_id: user.id })
    expect(household?.invite_code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)

    const { data: members } = await admin.from('household_members').select('user_id, role').eq('household_id', user.householdId)
    expect(members).toEqual([{ user_id: user.id, role: 'owner' }])

    const { data: lists } = await admin.from('shopping_lists').select('name, is_default').eq('household_id', user.householdId)
    expect(lists).toEqual([{ name: 'Grocery List', is_default: true }])
  })

  it('names the household after the email when there is no display name', async () => {
    const user = await createUser()
    const { data } = await user.client.from('households').select('name').eq('id', user.householdId).single()
    expect(data?.name).toBe(`${user.email.split('@')[0]}'s Household`)
  })

  it('returns the same household on every call', async () => {
    const user = await createUser()
    for (let i = 0; i < 3; i++) {
      const { data, error } = await user.client.rpc('ensure_user_setup')
      expect(error).toBeNull()
      expect(data).toBe(user.householdId)
    }
    const { count } = await adminClient().from('households').select('*', { count: 'exact', head: true }).eq('owner_id', user.id)
    expect(count).toBe(1)
  })

  it('creates one household when called many times at once (two tabs, a double render)', async () => {
    const user = await createUser({ setup: false })
    const results = await Promise.all(Array.from({ length: 6 }, () => user.client.rpc('ensure_user_setup')))
    expect(results.map((r) => r.error)).toEqual(Array(6).fill(null))
    expect(new Set(results.map((r) => r.data)).size).toBe(1)

    const { count } = await adminClient().from('households').select('*', { count: 'exact', head: true }).eq('owner_id', user.id)
    expect(count).toBe(1)
  })

  it('gives a new household to someone who was removed from theirs', async () => {
    const owner = await createUser()
    const member = await createUser()
    const id = await joinHousehold(member, owner)

    const removed = await owner.client.from('household_members').delete().eq('id', id).select()
    expect(removed.data).toHaveLength(1)

    const { data: newHousehold, error } = await member.client.rpc('ensure_user_setup')
    expect(error).toBeNull()
    expect(newHousehold).not.toBe(owner.householdId)
    expect(await memberId(member)).toBeTruthy()
  })

  it('cannot be called without signing in', async () => {
    expectDenied(await anonClient().rpc('ensure_user_setup'))
  })
})
