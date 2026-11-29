import { describe, expect, it } from 'vitest'
import {
  addFoodItem,
  adminClient,
  createUser,
  expectDenied,
  expectRaises,
  inviteCode,
  joinHousehold,
  memberId,
} from './helpers'

// Joining, leaving, roles and ownership. The invite code is the only way into
// a household (see the policies on pantry.household_members).

async function roleOf(userId: string) {
  const { data } = await adminClient().from('household_members').select('role, household_id').eq('user_id', userId).single()
  return data
}

async function householdOwner(householdId: string) {
  const { data } = await adminClient().from('households').select('owner_id').eq('id', householdId).single()
  return data?.owner_id
}

describe('joining', () => {
  it('nobody can add themselves to a household by inserting a row', async () => {
    const owner = await createUser()
    const outsider = await createUser({ setup: false })
    for (const role of ['member', 'admin', 'owner']) {
      expectDenied(await outsider.client.from('household_members').insert({ household_id: owner.householdId, user_id: outsider.id, role }))
    }
  })

  it('the invite code joins, ignoring case, spaces and dashes', async () => {
    const owner = await createUser()
    const joiner = await createUser()
    const oldHousehold = joiner.householdId
    await addFoodItem(owner, 'Shared rice')

    const code = await inviteCode(owner)
    const messy = ` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `
    const { data, error } = await joiner.client.rpc('join_household_by_invite', { p_invite_code: messy })
    expect(error).toBeNull()
    expect(data).toBe(owner.householdId)

    expect(await roleOf(joiner.id)).toEqual({ role: 'member', household_id: owner.householdId })
    const { data: items } = await joiner.client.from('food_items').select('name').eq('household_id', owner.householdId)
    expect(items).toEqual([{ name: 'Shared rice' }])

    // The joiner was alone in their old household, so it is gone
    const { data: old } = await adminClient().from('households').select('id').eq('id', oldHousehold)
    expect(old).toEqual([])
  })

  it('a wrong code or joining twice is refused', async () => {
    const owner = await createUser()
    const joiner = await createUser()
    expectRaises(await joiner.client.rpc('join_household_by_invite', { p_invite_code: 'WRONG234' }), 'Invalid invite code')
    await joinHousehold(joiner, owner)
    expectRaises(await joiner.client.rpc('join_household_by_invite', { p_invite_code: await inviteCode(owner) }), 'Already a member')
  })

  it('a new invite code replaces the old one, and only the owner can make one', async () => {
    const owner = await createUser()
    const member = await createUser()
    await joinHousehold(member, owner)
    const oldCode = await inviteCode(owner)

    const byMember = await member.client.rpc('regenerate_invite_code', { p_household_id: owner.householdId })
    expect(byMember.data).toBeNull()
    expect(await inviteCode(owner)).toBe(oldCode)

    const byOwner = await owner.client.rpc('regenerate_invite_code', { p_household_id: owner.householdId })
    expect(byOwner.error).toBeNull()
    expect(byOwner.data).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
    expect(byOwner.data).not.toBe(oldCode)

    const late = await createUser()
    expectRaises(await late.client.rpc('join_household_by_invite', { p_invite_code: oldCode }), 'Invalid invite code')
  })
})

describe('roles', () => {
  async function household() {
    const owner = await createUser()
    const admin = await createUser()
    const member = await createUser()
    const other = await createUser()
    const adminRow = await joinHousehold(admin, owner)
    const memberRow = await joinHousehold(member, owner)
    const otherRow = await joinHousehold(other, owner)
    const promoted = await owner.client.rpc('set_household_member_role', { p_member_id: adminRow, p_role: 'admin' })
    if (promoted.error) throw promoted.error
    return { owner, admin, member, other, adminRow, memberRow, otherRow, ownerRow: await memberId(owner) }
  }

  it('nobody can change a role with a plain update', async () => {
    const { member, memberRow } = await household()
    expectDenied(await member.client.from('household_members').update({ role: 'owner' }).eq('id', memberRow))
  })

  it('only the owner can change roles, and never to owner', async () => {
    const { owner, admin, memberRow } = await household()
    expectRaises(await admin.client.rpc('set_household_member_role', { p_member_id: memberRow, p_role: 'admin' }), 'Only the household owner')
    expectRaises(await owner.client.rpc('set_household_member_role', { p_member_id: memberRow, p_role: 'owner' }), 'Role must be admin or member')
  })

  it('an admin can remove a plain member, but not another admin or the owner', async () => {
    const h = await household()
    expect((await h.admin.client.from('household_members').delete().eq('id', h.memberRow).select()).data).toHaveLength(1)

    await h.owner.client.rpc('set_household_member_role', { p_member_id: h.otherRow, p_role: 'admin' })
    expect((await h.admin.client.from('household_members').delete().eq('id', h.otherRow).select()).data).toEqual([])
    expect((await h.admin.client.from('household_members').delete().eq('id', h.ownerRow).select()).data).toEqual([])
  })

  it('a plain member cannot remove anyone, but can leave', async () => {
    const h = await household()
    expect((await h.member.client.from('household_members').delete().eq('id', h.otherRow).select()).data).toEqual([])
    expect((await h.member.client.from('household_members').delete().eq('id', h.memberRow).select()).data).toHaveLength(1)
  })

  it('the owner cannot delete their own row (they leave through leave_household)', async () => {
    const h = await household()
    expect((await h.owner.client.from('household_members').delete().eq('id', h.ownerRow).select()).data).toEqual([])
  })
})

describe('ownership', () => {
  it('the owner can hand the household to a member and becomes an admin', async () => {
    const owner = await createUser()
    const member = await createUser()
    const row = await joinHousehold(member, owner)

    const { error } = await owner.client.rpc('transfer_household_ownership', { p_member_id: row })
    expect(error).toBeNull()
    expect(await householdOwner(owner.householdId)).toBe(member.id)
    expect((await roleOf(member.id))?.role).toBe('owner')
    expect((await roleOf(owner.id))?.role).toBe('admin')
  })

  it('nobody else can take or hand over ownership', async () => {
    const owner = await createUser()
    const member = await createUser()
    const row = await joinHousehold(member, owner)

    expectRaises(await member.client.rpc('transfer_household_ownership', { p_member_id: row }), 'Only the household owner')
    expect((await member.client.from('households').update({ owner_id: member.id }).eq('id', owner.householdId).select()).data).toEqual([])
    // The owner cannot give it away with a plain update either
    expectDenied(await owner.client.from('households').update({ owner_id: member.id }).eq('id', owner.householdId))
    expect(await householdOwner(owner.householdId)).toBe(owner.id)
  })
})

describe('leaving', () => {
  it('the only member cannot leave', async () => {
    const user = await createUser()
    expectRaises(await user.client.rpc('leave_household'), 'only member')
  })

  it('when the owner leaves, the member who joined first becomes owner, and the leaver gets a new household', async () => {
    const owner = await createUser()
    const first = await createUser()
    const second = await createUser()
    await joinHousehold(first, owner)
    await joinHousehold(second, owner)

    const { data: newHousehold, error } = await owner.client.rpc('leave_household')
    expect(error).toBeNull()
    expect(newHousehold).not.toBe(owner.householdId)

    expect(await householdOwner(owner.householdId)).toBe(first.id)
    expect((await roleOf(first.id))?.role).toBe('owner')
    expect((await roleOf(second.id))?.role).toBe('member')
    expect(await roleOf(owner.id)).toEqual({ role: 'owner', household_id: newHousehold })

    const { data: lists } = await adminClient().from('shopping_lists').select('is_default').eq('household_id', newHousehold)
    expect(lists).toEqual([{ is_default: true }])
  })
})
