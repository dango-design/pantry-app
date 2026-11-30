import { randomUUID } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FoodItem, Recipe, ShoppingListItem } from '@pantry/core'
import { createUser, joinHousehold, type TestUser } from './helpers'

// Runs the app's sync code (packages/data) against the local Supabase stack,
// with two devices in one household. The unit tests in packages/data/src/sync
// use a fake client that accepts any row. These tests catch what only the real
// database can: a mapper that writes a column the schema does not have, a value
// a check constraint refuses, a policy that blocks a write, writes sent in an
// order a foreign key refuses, or a field that does not survive the round trip.
//
// Each device is its own copy of the data package (vi.resetModules), so each
// has its own stores, outbox and sync engine, like two phones.
//
// Not covered: realtime. `npm run db:start` leaves the realtime service out,
// so here a device sees other devices' changes when it loads the household
// again (syncNow), which the app also does when it comes back online or to
// the foreground. Realtime delivery is covered only by the unit tests.

type DataModule = typeof import('../../packages/data/src/index')

interface Device {
  user: TestUser
  data: DataModule
  pantry: () => ReturnType<DataModule['usePantryStore']['getState']>
  allergy: () => ReturnType<DataModule['useAllergyStore']['getState']>
  /** Waits until every change on this device is saved to Supabase */
  settled: () => Promise<void>
  /** Loads the household from Supabase again, as the app does when it comes back to the foreground */
  sync: () => Promise<void>
}

const devices: Device[] = []
const syncWarnings: string[] = []

afterEach(async () => {
  for (const device of devices.splice(0)) await device.data.enterDemoMode()
  vi.restoreAllMocks()
  syncWarnings.length = 0
})

/**
 * The part of the user's signed-in client the sync engine uses. Realtime is
 * not running, so channels do nothing.
 */
function syncClient(user: TestUser) {
  const channel = {
    on: () => channel,
    subscribe: () => channel,
  }
  return {
    from: (table: string) => user.client.from(table),
    rpc: user.client.rpc.bind(user.client),
    auth: user.client.auth,
    channel: () => channel,
    removeChannel: () => {},
  }
}

/** Signs a user in on a new device and waits for the first load */
async function newDevice(user: TestUser): Promise<Device> {
  // The engine reports problems with console.warn. Any of them fails the test.
  if (!vi.isMockFunction(console.warn)) {
    vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
      syncWarnings.push(args.map(String).join(' '))
    })
  }

  vi.resetModules()
  const data: DataModule = await import('../../packages/data/src/index')
  const saved = new Map<string, string>()
  data.configurePantryData({
    storage: {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => void saved.set(key, value),
      removeItem: (key) => void saved.delete(key),
    },
    newId: randomUUID,
    supabaseClient: syncClient(user) as never,
  })
  await data.whenPantryDataReady()
  await data.enterCloudMode(user.id, user.householdId)

  const settled = () => waitForSync(data)
  const device: Device = {
    user,
    data,
    pantry: () => data.usePantryStore.getState(),
    allergy: () => data.useAllergyStore.getState(),
    settled,
    sync: async () => {
      await data.syncNow()
      await settled()
    },
  }
  devices.push(device)
  await settled()
  return device
}

/** Waits until the device has loaded the household and sent every queued change. Fails at once on a sync error. */
async function waitForSync(data: DataModule, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const s = data.getSyncStatus()
    if (s.status === 'error' || s.status === 'offline') {
      throw new Error(`Sync ${s.status}: ${s.lastError ?? 'no message'}\n${syncWarnings.join('\n')}`)
    }
    if (s.lastHydratedAt && s.status === 'idle' && s.pending === 0) {
      expect(syncWarnings).toEqual([])
      return
    }
    if (Date.now() > deadline) throw new Error(`Sync did not finish: ${JSON.stringify(s)}`)
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}

/** A user who owns a household, and a second user who joined it */
async function household(): Promise<[TestUser, TestUser]> {
  const owner = await createUser({ displayName: 'Owner' })
  const member = await createUser({ displayName: 'Member' })
  await joinHousehold(member, owner)
  return [owner, member]
}

// --- fixtures: every optional field set, so each one is checked -------------

function foodItem(user: TestUser, overrides: Partial<FoodItem> = {}): Omit<FoodItem, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    householdId: user.householdId,
    name: 'Greek yogurt',
    category: 'dairy',
    subcategory: 'yogurt',
    quantity: 2.5,
    quantityUnit: 'cup',
    originalQuantity: 4,
    storageLocation: 'refrigerator',
    purchaseDate: '2026-11-20',
    expirationDate: '2026-12-04',
    expirationSource: 'scanned',
    freshnessScore: 80,
    barcode: '0123456789012',
    gtin: '00123456789012',
    brand: 'Fage',
    imageUrl: 'https://example.test/yogurt.png',
    notes: 'Top shelf',
    tags: ['breakfast', 'protein'],
    addedBy: user.id,
    addedVia: 'barcode',
    status: 'active',
    role: 'breakfast',
    roleSource: 'manual',
    servings: 5,
    touchedAt: '2026-11-25T08:30:00.000Z',
    ...overrides,
  }
}

function shoppingItem(): Omit<ShoppingListItem, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    // The device fills in the household's list
    shoppingListId: '',
    name: 'Oat milk',
    category: 'beverages',
    quantity: 2,
    quantityUnit: 'l',
    notes: 'Barista edition',
    source: 'manual',
    isChecked: false,
    priority: 'high',
    store: 'Corner shop',
    aisle: '4',
  }
}

function recipe(): Omit<Recipe, 'id' | 'createdAt' | 'updatedAt'> {
  return {
    name: 'Overnight oats',
    description: 'Soak overnight',
    ingredients: [
      { name: 'Oats', quantity: 0.5, unit: 'cup', isOptional: false },
      { name: 'Honey', quantity: 1, unit: 'tbsp', preparation: 'warmed', isOptional: true, substitutes: ['Maple syrup'] },
    ],
    instructions: ['Mix', 'Leave in the fridge overnight'],
    prepTimeMinutes: 5,
    cookTimeMinutes: 0,
    servings: 2,
    difficulty: 'easy',
    cuisine: 'Swiss',
    tags: ['breakfast'],
    dietaryInfo: ['vegetarian'],
    imageUrl: 'https://example.test/oats.png',
    sourceUrl: 'https://example.test/oats',
    isFavorite: true,
    timesCooked: 3,
    lastCookedAt: '2026-11-24T07:00:00.000Z',
    rating: 4,
    notes: 'Add berries',
    source: 'user',
  }
}

/** Adds one of everything that syncs on this device */
function addOneOfEach(device: Device) {
  const p = device.pantry()
  const item = p.addItem(foodItem(device.user))
  p.addShoppingItem(shoppingItem())
  const r = p.addRecipe(recipe())
  p.addMealPlanEntry({ date: '2026-11-30', slot: 'breakfast', recipeId: r.id, servings: 2, status: 'planned' })
  p.addStaple({ name: 'Rice', category: 'pantry', unit: 'lb', minQuantity: 1, buyQuantity: 2, dailyUse: 0.25, autoAdd: true })

  const a = device.allergy()
  a.addProfile({
    name: 'Sam',
    color: a.profiles.length === 0 ? '#e11d48' : '#2563eb',
    allergens: [{ allergenId: 'peanut', severity: 'severe', avoidMayContain: true }, { allergenId: 'milk', severity: 'mild' }],
    customAvoids: [{ term: 'sesame oil', severity: 'moderate' }],
  })
  a.saveProduct({ gtin: '00012345678905', list: 'avoid', name: 'Peanut bar', brand: 'Snacko' })
  a.addScan({ gtin: '00098765432109', overall: 'yellow', name: 'Trail mix', brand: null })
  return { item, recipe: r }
}

/** Everything a device keeps that syncs, for comparing two devices */
function synced(device: Device) {
  const { inventory, shoppingList, recipes, mealPlan, staples } = device.pantry()
  const { profiles, saved, scans } = device.allergy()
  return { inventory, shoppingList, recipes, mealPlan, staples, profiles, saved, scans }
}

/**
 * The rows as Supabase should have them. When the sync code writes a row it
 * fills in some fields from the session rather than the row (see the top of
 * packages/data/src/sync/mappers.ts): the household, the default shopping
 * list, and who created a recipe. The device that made the row keeps its own
 * placeholders until it next loads the household.
 */
async function asSaved(data: ReturnType<typeof synced>, user: TestUser) {
  const { data: list, error } = await user.client
    .from('shopping_lists')
    .select('id')
    .eq('household_id', user.householdId)
    .eq('is_default', true)
    .single()
  if (error) throw error
  return {
    ...data,
    shoppingList: data.shoppingList.map((item) => ({ ...item, shoppingListId: list.id })),
    recipes: data.recipes.map((r) => ({ ...r, householdId: user.householdId, createdBy: r.createdBy ?? user.id })),
    profiles: data.profiles.map((p) => ({ ...p, householdId: user.householdId })),
  }
}

// --- tests -------------------------------------------------------------------

describe('sync between two devices in one household', () => {
  it('saves every synced table, and the other person loads the same data', async () => {
    const [owner, member] = await household()
    const phone = await newDevice(owner)
    addOneOfEach(phone)
    await phone.settled()

    const laptop = await newDevice(member)
    const sent = synced(phone)
    const loaded = synced(laptop)

    for (const [key, rows] of Object.entries(sent)) {
      expect(rows, `${key} on the first device`).toHaveLength(1)
    }
    expect(loaded).toEqual(await asSaved(sent, owner))
  })

  it('sends edits and deletes both ways', async () => {
    const [owner, member] = await household()
    const phone = await newDevice(owner)
    const { item } = addOneOfEach(phone)
    const rice = phone.pantry().staples[0]
    await phone.settled()
    const laptop = await newDevice(member)

    // Owner's phone: use some yogurt, tick the list item, delete the scan
    phone.pantry().consumeItem(item.id, 1)
    phone.pantry().toggleShoppingItem(phone.pantry().shoppingList[0].id)
    phone.allergy().addScan({ gtin: '00098765432109', overall: 'red', name: 'Trail mix', brand: null })
    await phone.settled()
    await laptop.sync()
    expect(laptop.pantry().inventory[0].quantity).toBe(1.5)
    expect(laptop.pantry().shoppingList[0].isChecked).toBe(true)
    expect(laptop.pantry().shoppingList[0].checkedAt).toBe(phone.pantry().shoppingList[0].checkedAt)
    expect(laptop.allergy().scans.map((s) => s.overall)).toEqual(['red'])

    // Member's laptop: rename the recipe, remove the staple, edit the profile
    const recipeId = laptop.pantry().recipes[0].id
    laptop.pantry().updateRecipe(recipeId, { name: 'Bircher muesli', timesCooked: 4 })
    laptop.pantry().removeStaple(rice.id)
    const profile = laptop.allergy().profiles[0]
    laptop.allergy().updateProfile(profile.id, { ...profile, allergens: [] })
    await laptop.settled()
    await phone.sync()
    expect(phone.pantry().recipes.map((r) => [r.name, r.timesCooked])).toEqual([['Bircher muesli', 4]])
    expect(phone.pantry().staples).toEqual([])
    expect(phone.allergy().profiles[0].allergens).toEqual([])

    // The database sets updated_at when it saves a row, so the device that
    // made a change has its own clock's time until it loads again
    await laptop.sync()
    expect(synced(phone)).toEqual(synced(laptop))
  })

  it('deleting a recipe also deletes its meal plan entries, on both devices', async () => {
    const [owner, member] = await household()
    const phone = await newDevice(owner)
    const { recipe: r } = addOneOfEach(phone)
    await phone.settled()
    const laptop = await newDevice(member)
    expect(laptop.pantry().mealPlan).toHaveLength(1)

    laptop.pantry().deleteRecipe(r.id)
    await laptop.settled()
    await phone.sync()
    expect(phone.pantry().recipes).toEqual([])
    expect(phone.pantry().mealPlan).toEqual([])
  })

  it('when both devices edit the same item, the last change saved wins on both', async () => {
    const [owner, member] = await household()
    const phone = await newDevice(owner)
    const { item } = addOneOfEach(phone)
    await phone.settled()
    const laptop = await newDevice(member)

    phone.pantry().updateItem(item.id, { notes: 'From the phone' })
    await phone.settled()
    // The laptop has not loaded the phone's change, and saves after it
    laptop.pantry().updateItem(item.id, { notes: 'From the laptop' })
    await laptop.settled()

    await phone.sync()
    await laptop.sync()
    expect(phone.pantry().inventory[0].notes).toBe('From the laptop')
    expect(synced(phone)).toEqual(synced(laptop))
  })

  it('a device in another household loads none of it', async () => {
    const [owner] = await household()
    const phone = await newDevice(owner)
    addOneOfEach(phone)
    await phone.settled()

    const stranger = await newDevice(await createUser())
    for (const [key, rows] of Object.entries(synced(stranger))) {
      expect(rows, key).toEqual([])
    }
  })
})
