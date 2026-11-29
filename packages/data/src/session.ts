// Switches the stores between demo mode and a signed-in user's cloud data,
// and runs the sync engine while signed in. The auth provider calls these;
// they have no React in them, so they work the same on web and mobile.

import { getStorage, getSupabaseOrNull, onConfigured, type KeyValueStorage } from './config'
import { usePantryStore } from './store/pantryStore'
import { emptyAllergyState, useAllergyStore } from './store/allergyStore'
import { useDataModeStore } from './store/mode'
import { getScope, setPersistPaused, setScope, type StoreScope } from './store/scope'
import { readCloudMeta, SyncEngine } from './sync/engine'
import type { SyncClient } from './sync/client'
import { INITIAL_SYNC_STATE, setSyncStatus } from './sync/status'
import { checkLocalImport, resetLocalImport, snapshotLegacyData } from './localImport'

let engine: SyncEngine | null = null
let ready: Promise<void> = Promise.resolve()
// Scope switches run one after another, never overlapping
let switching: Promise<void> = Promise.resolve()

const EMPTY_PANTRY = { inventory: [], shoppingList: [], recipes: [], mealPlan: [], staples: [] }

onConfigured(() => {
  engine?.stop()
  engine = null
  setScope({ kind: 'demo' })
  useDataModeStore.setState({ mode: 'demo', userId: null, householdId: null })
  setSyncStatus({ ...INITIAL_SYNC_STATE })
  // With a synchronous storage (localStorage) this finishes before
  // configurePantryData returns, so the first render already has the data
  const hydrated = Promise.all([usePantryStore.persist.rehydrate(), useAllergyStore.persist.rehydrate()])
  ready = (async () => {
    await hydrated
    // Keep a copy of data a signed-in user saved on this device before sync
    // existed, so it can be imported and nothing can overwrite it first
    const storage = getStorage()
    if (storage) await snapshotLegacyData(storage)
  })()
})

/** Resolves when the stores have loaded their saved data. With localStorage this happens during configurePantryData. */
export function whenPantryDataReady(): Promise<void> {
  return ready
}

async function switchScope(next: StoreScope): Promise<void> {
  setPersistPaused(true)
  try {
    usePantryStore.setState(EMPTY_PANTRY)
    useAllergyStore.setState({ ...emptyAllergyState })
    setScope(next)
    await Promise.all([usePantryStore.persist.rehydrate(), useAllergyStore.persist.rehydrate()])
  } finally {
    setPersistPaused(false)
  }
}

function serially(task: () => Promise<void>): Promise<void> {
  const run = switching.then(task, task)
  switching = run.catch(() => {})
  return run
}

/** Leaves cloud mode and shows this device's demo data again. Never deletes cloud data. */
export function enterDemoMode(): Promise<void> {
  return serially(async () => {
    await ready
    engine?.stop()
    engine = null
    resetLocalImport()
    setSyncStatus({ ...INITIAL_SYNC_STATE })
    useDataModeStore.setState({ mode: 'demo', userId: null, householdId: null })
    if (getScope().kind !== 'demo') await switchScope({ kind: 'demo' })
  })
}

/**
 * Shows the signed-in user's household: loads this device's copy of it at
 * once, then starts the sync engine, which loads the household from Supabase
 * and keeps it in sync.
 */
export function enterCloudMode(userId: string, householdId: string): Promise<void> {
  return serially(async () => {
    await ready
    const client = getSupabaseOrNull()
    if (!client) return
    if (engine && engine.userId === userId && engine.householdId === householdId) return

    engine?.stop()
    engine = null
    const storage = getStorage()
    const meta = await readCloudMeta(storage, userId)

    const scope = getScope()
    if (scope.kind !== 'cloud' || scope.userId !== userId) await switchScope({ kind: 'cloud', userId })
    // This device's copy belongs to another household (the person joined or
    // left one). Start empty rather than show, or send, the old household's rows.
    if (meta && meta.householdId !== householdId) {
      usePantryStore.setState(EMPTY_PANTRY)
      useAllergyStore.setState({ profiles: [], saved: [], scans: [] })
    }
    usePantryStore.setState({ isDemoMode: false })
    useDataModeStore.setState({ mode: 'cloud', userId, householdId })

    engine = new SyncEngine({
      client: client as unknown as SyncClient,
      storage,
      userId,
      householdId,
      shoppingListId: meta?.householdId === householdId ? meta.shoppingListId : null,
      onHydrated: ({ serverEmpty }) => {
        void checkLocalImport(storage as KeyValueStorage | null, userId, serverEmpty)
      },
    })
    await engine.start()
  })
}

/** The household this device last used for the user, for starting offline */
export async function cachedHouseholdId(userId: string): Promise<string | null> {
  return (await readCloudMeta(getStorage(), userId))?.householdId ?? null
}

/** Loads the household again and sends waiting changes. Safe to call often. */
export function syncNow(): Promise<void> {
  return engine?.syncNow() ?? Promise.resolve()
}

// The last state passed to setAppActive
let appActive = true

/**
 * Tell the package when the app goes to the background or comes back. On
 * React Native, call it from an AppState listener: it pauses token refresh in
 * the background (as supabase-js asks) and syncs on return.
 */
export function setAppActive(active: boolean): void {
  const client = getSupabaseOrNull()
  if (!client) return
  appActive = active
  // Outside a browser, supabase-js starts token refresh on its own when it
  // finishes loading the saved session (GoTrueClient._initialize calls
  // _handleVisibilityChange, which calls startAutoRefresh). Wait for that to
  // finish, then apply the latest state. Otherwise an app that opens in the
  // background would stop refresh first and supabase-js would start it again.
  void client.auth.initialize().then(() => {
    if (getSupabaseOrNull() !== client) return
    if (appActive) void client.auth.startAutoRefresh()
    else void client.auth.stopAutoRefresh()
  })
  if (active) void syncNow()
}

/** The running engine. For tests. */
export function getSyncEngine(): SyncEngine | null {
  return engine
}
