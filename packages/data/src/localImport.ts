// Importing data saved on this device before sync existed.
//
// Before this package, a signed-in user's pantry lived only in the browser,
// in pantry-demo-store (with isDemoMode false) and pantry-allergy-store. On
// start, that data is copied to its own key (pantry-local-import) so nothing
// can overwrite it. On the first cloud sign-in, if the household has no rows
// yet, the app offers to copy it into the household with fresh ids.
//
// Nothing here deletes the old data. Dismissing the offer or importing marks
// it done for that user on this device.

import { create } from 'zustand'
import type { FoodItem, MealPlanEntry, Recipe, ShoppingListItem, Staple } from '@pantry/core'
import type { AllergyProfile, SavedProduct, ScanEntry } from '@pantry/core/allergy/types'
import { getStorage, type KeyValueStorage } from './config'
import { isUuid, newId } from './ids'
import { useDataModeStore } from './store/mode'
import { usePantryStore } from './store/pantryStore'
import { useAllergyStore } from './store/allergyStore'
import { DEMO_ALLERGY_KEY, DEMO_PANTRY_KEY } from './store/scope'

export const LEGACY_SNAPSHOT_KEY = 'pantry-local-import'
const doneKey = (userId: string) => `pantry-local-import-done:${userId}`

export interface LegacyPantryData {
  inventory?: FoodItem[]
  shoppingList?: ShoppingListItem[]
  recipes?: Recipe[]
  mealPlan?: MealPlanEntry[]
  staples?: Staple[]
}

export interface LegacyAllergyData {
  profiles?: AllergyProfile[]
  saved?: SavedProduct[]
  scans?: ScanEntry[]
}

export interface LegacySnapshot {
  savedAt: string
  pantry: LegacyPantryData
  allergy: LegacyAllergyData
}

export interface LocalImportCounts {
  inventory: number
  shoppingList: number
  recipes: number
  mealPlan: number
  staples: number
  allergyProfiles: number
  savedProducts: number
  scans: number
}

// The ids the demo seed uses: demo-item-1, demo-recipe-3, shop-2 and so on.
// Rows added by a person have long ids with a time and random part.
const SEED_ID = /^(demo-item|demo-staple-item|demo-recipe|demo-meal|demo-staple|shop)-\d{1,3}$/

/** True when every row is from the demo seed, so there is nothing of the person's own to import */
export function isUntouchedSeed(data: LegacyPantryData): boolean {
  const all = [...(data.inventory ?? []), ...(data.shoppingList ?? []), ...(data.recipes ?? []), ...(data.mealPlan ?? []), ...(data.staples ?? [])]
  return all.every((row) => SEED_ID.test(row.id))
}

export function countLegacy(snapshot: Pick<LegacySnapshot, 'pantry' | 'allergy'>): LocalImportCounts {
  return {
    inventory: snapshot.pantry.inventory?.length ?? 0,
    shoppingList: snapshot.pantry.shoppingList?.length ?? 0,
    recipes: snapshot.pantry.recipes?.length ?? 0,
    mealPlan: snapshot.pantry.mealPlan?.length ?? 0,
    staples: snapshot.pantry.staples?.length ?? 0,
    allergyProfiles: snapshot.allergy.profiles?.length ?? 0,
    savedProducts: snapshot.allergy.saved?.length ?? 0,
    scans: snapshot.allergy.scans?.length ?? 0,
  }
}

function total(counts: LocalImportCounts): number {
  return Object.values(counts).reduce((sum, n) => sum + n, 0)
}

function parseState<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { state?: T }
    return parsed?.state ?? null
  } catch {
    return null
  }
}

/**
 * Copies legacy signed-in data to its own key, once. Runs at start, before
 * anything (like turning on demo mode) can replace pantry-demo-store.
 */
export async function snapshotLegacyData(storage: KeyValueStorage): Promise<void> {
  try {
    if (await storage.getItem(LEGACY_SNAPSHOT_KEY)) return
    const pantry = parseState<LegacyPantryData & { isDemoMode?: boolean }>(await storage.getItem(DEMO_PANTRY_KEY))
    if (!pantry || pantry.isDemoMode !== false) return
    const allergy = parseState<LegacyAllergyData>(await storage.getItem(DEMO_ALLERGY_KEY)) ?? {}
    const snapshot: LegacySnapshot = {
      savedAt: new Date().toISOString(),
      pantry: {
        inventory: pantry.inventory ?? [],
        shoppingList: pantry.shoppingList ?? [],
        recipes: pantry.recipes ?? [],
        mealPlan: pantry.mealPlan ?? [],
        staples: pantry.staples ?? [],
      },
      allergy: { profiles: allergy.profiles ?? [], saved: allergy.saved ?? [], scans: allergy.scans ?? [] },
    }
    const pantryRows = total({ ...countLegacy(snapshot), allergyProfiles: 0, savedProducts: 0, scans: 0 })
    if (pantryRows === 0 || isUntouchedSeed(snapshot.pantry)) return
    await storage.setItem(LEGACY_SNAPSHOT_KEY, JSON.stringify(snapshot))
  } catch (error) {
    console.warn('Could not check for data saved before sync:', error)
  }
}

export async function readLegacySnapshot(storage: KeyValueStorage | null): Promise<LegacySnapshot | null> {
  if (!storage) return null
  try {
    const raw = await storage.getItem(LEGACY_SNAPSHOT_KEY)
    return raw ? (JSON.parse(raw) as LegacySnapshot) : null
  } catch {
    return null
  }
}

export interface BuiltImport {
  pantry: Required<LegacyPantryData>
  allergy: Required<LegacyAllergyData>
  counts: LocalImportCounts
}

/**
 * The legacy rows with new ids, ready to add to the household. References
 * between rows follow the new ids: a plan entry points at its recipe's new
 * id, a list item at its pantry row's new id. A plan entry whose recipe is
 * gone is left out.
 */
export function buildLocalImport(
  snapshot: Pick<LegacySnapshot, 'pantry' | 'allergy'>,
  ctx: { householdId: string; userId: string },
  makeId: () => string = newId,
): BuiltImport {
  const ids = new Map<string, string>()
  const fresh = (oldId: string) => {
    const id = makeId()
    ids.set(oldId, id)
    return id
  }
  const user = (value: string | undefined) => (isUuid(value) ? value : ctx.userId)

  const inventory = (snapshot.pantry.inventory ?? []).map((item): FoodItem => ({
    ...item,
    id: fresh(item.id),
    householdId: ctx.householdId,
    addedBy: user(item.addedBy),
  }))
  const recipes = (snapshot.pantry.recipes ?? []).map((recipe): Recipe => ({
    ...recipe,
    id: fresh(recipe.id),
    householdId: ctx.householdId,
    createdBy: user(recipe.createdBy),
  }))
  const staples = (snapshot.pantry.staples ?? []).map((staple): Staple => ({ ...staple, id: fresh(staple.id) }))
  const shoppingList = (snapshot.pantry.shoppingList ?? []).map((item): ShoppingListItem => ({
    ...item,
    id: fresh(item.id),
    sourceItemId: item.sourceItemId ? ids.get(item.sourceItemId) : undefined,
    checkedBy: isUuid(item.checkedBy) ? item.checkedBy : undefined,
  }))
  const mealPlan = (snapshot.pantry.mealPlan ?? []).flatMap((entry): MealPlanEntry[] => {
    const recipeId = ids.get(entry.recipeId)
    return recipeId ? [{ ...entry, id: fresh(entry.id), recipeId }] : []
  })

  const profiles = (snapshot.allergy.profiles ?? []).map((p): AllergyProfile => ({ ...p, id: fresh(p.id), householdId: ctx.householdId }))
  const saved = (snapshot.allergy.saved ?? []).map((s): SavedProduct => ({ ...s, id: fresh(s.id) }))
  const scans = (snapshot.allergy.scans ?? []).map((s): ScanEntry => ({ ...s, id: fresh(s.id) }))

  const pantry = { inventory, shoppingList, recipes, mealPlan, staples }
  const allergy = { profiles, saved, scans }
  return { pantry, allergy, counts: countLegacy({ pantry, allergy }) }
}

// --- what the screens see ----------------------------------------------------

export interface LocalImportState {
  /** True when there is data from before sync to offer and the household is empty */
  available: boolean
  counts: LocalImportCounts | null
  importing: boolean
}

export const useLocalImportStore = create<LocalImportState>()(() => ({ available: false, counts: null, importing: false }))

/** React hook: the import offer for the signed-in user. */
export function useLocalImport(): LocalImportState {
  return useLocalImportStore()
}

/** Called after each hydrate. Offers the import when there is legacy data, it is not done, and the household is empty. */
export async function checkLocalImport(storage: KeyValueStorage | null, userId: string, serverEmpty: boolean): Promise<void> {
  if (!storage) return
  const snapshot = await readLegacySnapshot(storage)
  const done = await Promise.resolve(storage.getItem(doneKey(userId))).catch(() => null)
  const counts = snapshot ? countLegacy(snapshot) : null
  const offer = !!snapshot && !done && serverEmpty && !!counts && total(counts) > 0
  // Once offered, keep offering until it is used or dismissed, even after the
  // household gets its first row (the offer would otherwise vanish mid-thought)
  if (offer || !useLocalImportStore.getState().available) {
    useLocalImportStore.setState({ available: offer, counts: offer ? counts : null })
  }
}

export function resetLocalImport(): void {
  useLocalImportStore.setState({ available: false, counts: null, importing: false })
}

/**
 * Copies the data saved before sync into the signed-in household. The sync
 * engine then sends it to Supabase like any other change. Returns what was added.
 */
export async function importLocalData(): Promise<LocalImportCounts> {
  const storage = getStorage()
  const { mode, userId, householdId } = useDataModeStore.getState()
  if (mode !== 'cloud' || !userId || !householdId) throw new Error('Sign in to import data into your household.')
  const snapshot = await readLegacySnapshot(storage)
  if (!snapshot) throw new Error('There is no data from before sync on this device.')

  useLocalImportStore.setState({ importing: true })
  try {
    const built = buildLocalImport(snapshot, { householdId, userId })
    usePantryStore.setState((state) => ({
      inventory: [...state.inventory, ...built.pantry.inventory],
      recipes: [...state.recipes, ...built.pantry.recipes],
      staples: [...state.staples, ...built.pantry.staples],
      shoppingList: [...state.shoppingList, ...built.pantry.shoppingList],
      mealPlan: [...state.mealPlan, ...built.pantry.mealPlan],
    }))
    useAllergyStore.setState((state) => ({
      profiles: [...state.profiles, ...built.allergy.profiles],
      saved: [...built.allergy.saved, ...state.saved],
      scans: [...built.allergy.scans, ...state.scans],
    }))
    await markDone(storage, userId)
    useLocalImportStore.setState({ available: false, counts: null })
    return built.counts
  } finally {
    useLocalImportStore.setState({ importing: false })
  }
}

/** Hides the offer for this user on this device. The old data stays where it is. */
export async function dismissLocalImport(): Promise<void> {
  const { userId } = useDataModeStore.getState()
  useLocalImportStore.setState({ available: false, counts: null })
  if (userId) await markDone(getStorage(), userId)
}

async function markDone(storage: KeyValueStorage | null, userId: string): Promise<void> {
  if (!storage) return
  await storage.setItem(doneKey(userId), new Date().toISOString())
}
