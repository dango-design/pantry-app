import { describe, expect, it } from 'vitest'
import type { FoodItem, Staple } from '@pantry/core'
import { FakeSupabase } from './fakeClient.testutil'
import { Outbox } from './outbox'
import { memoryStorage } from '../testing.testutil'
import type { RowContext } from './mappers'

const ctx: RowContext = {
  householdId: '0b0b0b0b-0000-4000-8000-000000000001',
  userId: '0b0b0b0b-0000-4000-8000-000000000002',
  shoppingListId: '0b0b0b0b-0000-4000-8000-000000000003',
}
const OTHER_MEMBER = '0b0b0b0b-0000-4000-8000-0000000000ff'
const uuid = (n: number) => `0c0c0c0c-0000-4000-8000-${String(n).padStart(12, '0')}`
const NOW = '2026-11-28T10:00:00.000Z'

function food(n: number, overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: uuid(n), householdId: ctx.householdId, name: `Item ${n}`, category: 'pantry', quantity: 1, quantityUnit: 'count',
    originalQuantity: 1, storageLocation: 'pantry', purchaseDate: '2026-11-28', expirationDate: '2027-11-28',
    expirationSource: 'calculated', freshnessScore: 100, tags: [], addedBy: ctx.userId, addedVia: 'manual', status: 'active',
    createdAt: NOW, updatedAt: NOW, ...overrides,
  }
}

function staple(n: number): Staple {
  return {
    id: uuid(n), name: `Staple ${n}`, category: 'pantry', unit: 'count', minQuantity: 1, buyQuantity: 2,
    autoAdd: true, countedAt: NOW, createdAt: NOW, updatedAt: NOW,
  }
}

describe('outbox', () => {
  it('sends a create as an insert, a change as an update and a removal as a delete, in order', async () => {
    const db = new FakeSupabase()
    db.seed('food_items', [{ id: uuid(2), quantity: 1 }, { id: uuid(3), quantity: 1 }])
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'insert', food(1))
    outbox.enqueue('food_items', uuid(2), 'update', food(2, { quantity: 5 }))
    outbox.enqueue('food_items', uuid(3), 'delete')

    const report = await outbox.flush(db, ctx)

    expect(report).toMatchObject({ sent: 3, failures: [], missingTables: [] })
    expect(db.writes.map((w) => [w.op, w.id])).toEqual([['insert', uuid(1)], ['update', uuid(2)], ['delete', uuid(3)]])
    expect(db.rows('food_items').find((r) => r.id === uuid(2))).toMatchObject({ quantity: 5, household_id: ctx.householdId })
    expect(outbox.size).toBe(0)
  })

  it('combines repeated writes to one row and keeps its place in the queue', async () => {
    const db = new FakeSupabase()
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'insert', food(1))
    outbox.enqueue('staples', uuid(9), 'insert', staple(9))
    outbox.enqueue('food_items', uuid(1), 'update', food(1, { quantity: 2 }))
    outbox.enqueue('food_items', uuid(1), 'update', food(1, { quantity: 3 }))
    expect(outbox.list().map((e) => [e.key, e.op])).toEqual([
      [`food_items:${uuid(1)}`, 'insert'],
      [`staples:${uuid(9)}`, 'insert'],
    ])

    await outbox.flush(db, ctx)
    expect(db.writes.map((w) => [w.table, w.op])).toEqual([['food_items', 'insert'], ['staples', 'insert']])
    expect(db.rows('food_items')[0]).toMatchObject({ quantity: 3 })
  })

  it('turns an update then a delete into one delete, and a delete then a re-add into an insert', async () => {
    const db = new FakeSupabase()
    db.seed('food_items', [{ id: uuid(1), quantity: 1 }, { id: uuid(2), quantity: 1 }])
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'update', food(1, { quantity: 4 }))
    outbox.enqueue('food_items', uuid(1), 'delete')
    // Undo of a delete puts the same row back
    outbox.enqueue('food_items', uuid(2), 'delete')
    outbox.enqueue('food_items', uuid(2), 'insert', food(2, { quantity: 7 }))
    expect(outbox.list().map((e) => e.op)).toEqual(['delete', 'insert'])

    await outbox.flush(db, ctx)
    expect(db.rows('food_items').map((r) => [r.id, r.quantity])).toEqual([[uuid(2), 7]])
    // The row was still on the server, so the insert became an update
    expect(db.writes.map((w) => w.op)).toEqual(['delete', 'update'])
  })

  it('keeps everything queued when the network is down, and sends it later', async () => {
    const db = new FakeSupabase()
    db.offline = true
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'insert', food(1))
    outbox.enqueue('food_items', uuid(2), 'insert', food(2))

    const report = await outbox.flush(db, ctx)
    expect(report.transientError?.message).toMatch(/Failed to fetch/)
    expect(outbox.size).toBe(2)
    expect(db.writes).toEqual([])

    db.offline = false
    expect((await outbox.flush(db, ctx)).sent).toBe(2)
    expect(outbox.size).toBe(0)
  })

  it('keeps rows for a missing table queued and still sends the other tables', async () => {
    const db = new FakeSupabase()
    db.missingTables.add('staples')
    const outbox = new Outbox()
    outbox.enqueue('staples', uuid(1), 'insert', staple(1))
    outbox.enqueue('food_items', uuid(2), 'insert', food(2))
    outbox.enqueue('staples', uuid(3), 'insert', staple(3))

    const report = await outbox.flush(db, ctx)
    expect(report.missingTables).toEqual(['staples'])
    expect(db.writes.map((w) => w.table)).toEqual(['food_items'])
    expect(outbox.list().map((e) => e.table)).toEqual(['staples', 'staples'])
  })

  it('keeps a refused row queued and reports it, without blocking the rest', async () => {
    const db = new FakeSupabase()
    db.refuse = (_table, row) => row.name === 'Item 1'
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'insert', food(1))
    outbox.enqueue('food_items', uuid(2), 'insert', food(2))

    const report = await outbox.flush(db, ctx)
    expect(report.failures).toHaveLength(1)
    expect(report.failures[0].key).toBe(`food_items:${uuid(1)}`)
    expect(outbox.list().map((e) => e.id)).toEqual([uuid(1)])
  })

  it('re-creates a row another device deleted, as written by the current user', async () => {
    const db = new FakeSupabase()
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'update', food(1, { addedBy: OTHER_MEMBER, quantity: 2 }))
    await outbox.flush(db, ctx)
    expect(db.writes.map((w) => w.op)).toEqual(['insert'])
    // The INSERT policy requires added_by to be the person inserting
    expect(db.rows('food_items')[0]).toMatchObject({ added_by: ctx.userId, quantity: 2 })
  })

  it('updates another member’s row without changing who added it', async () => {
    const db = new FakeSupabase()
    db.seed('food_items', [{ id: uuid(1), added_by: OTHER_MEMBER, quantity: 1 }])
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'update', food(1, { addedBy: OTHER_MEMBER, quantity: 0 }))
    await outbox.flush(db, ctx)
    expect(db.rows('food_items')[0]).toMatchObject({ added_by: OTHER_MEMBER, quantity: 0 })
  })

  it('sends rows without a column the database does not have yet', async () => {
    const db = new FakeSupabase()
    db.missingColumns.set('food_items', new Set(['gtin']))
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'insert', food(1, { gtin: '00012345678905' }))
    outbox.enqueue('food_items', uuid(2), 'insert', food(2, { gtin: '00012345678912' }))

    const report = await outbox.flush(db, ctx)
    expect(report.sent).toBe(2)
    expect(report.missingColumns).toEqual(['food_items.gtin'])
    expect(db.rows('food_items').every((r) => !('gtin' in r))).toBe(true)
  })

  it('saves the queue to storage and loads it back', async () => {
    const storage = memoryStorage()
    const first = new Outbox({ storage, storageKey: 'outbox' })
    first.enqueue('food_items', uuid(1), 'insert', food(1))
    first.enqueue('food_items', uuid(2), 'delete')

    const second = new Outbox({ storage, storageKey: 'outbox' })
    await second.load()
    expect(second.list().map((e) => [e.id, e.op])).toEqual([[uuid(1), 'insert'], [uuid(2), 'delete']])
  })

  it('keeps a change made while the earlier write was on its way', async () => {
    const db = new FakeSupabase()
    const outbox = new Outbox()
    outbox.enqueue('food_items', uuid(1), 'insert', food(1))
    const flushing = outbox.flush(db, ctx)
    // The insert is in flight; the person edits the row again
    outbox.enqueue('food_items', uuid(1), 'update', food(1, { quantity: 9 }))
    await flushing
    // Both writes went out, and the row on the server has the newest quantity
    expect(outbox.size).toBe(0)
    expect(db.rows('food_items')[0]).toMatchObject({ quantity: 9 })
  })
})
