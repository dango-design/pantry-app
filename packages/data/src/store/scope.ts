// Which saved copy of the stores is in use.
//
// The pantry and allergy stores are zustand stores with `persist`. Their
// storage goes through this module, which picks the storage key by scope:
//
//   demo            pantry-demo-store and pantry-allergy-store, the same keys
//                   the web app used before this package. Demo data, and the
//                   data of anyone who used the app signed in before sync.
//   cloud (a user)  pantry-cloud:<userId> and pantry-allergy-cloud:<userId>.
//                   A local copy of the household's data from Supabase, so
//                   the app opens with it straight away and works offline.
//
// Demo data and cloud data are never written to each other's keys.

import { createJSONStorage, type StateStorage } from 'zustand/middleware'
import { getStorage } from '../config'

export const DEMO_PANTRY_KEY = 'pantry-demo-store'
export const DEMO_ALLERGY_KEY = 'pantry-allergy-store'

export type StoreScope = { kind: 'demo' } | { kind: 'cloud'; userId: string }

let scope: StoreScope = { kind: 'demo' }
// While switching scope, nothing is saved, so clearing the stores does not
// overwrite the copy being switched to.
let paused = false

export function getScope(): StoreScope {
  return scope
}

export function setScope(next: StoreScope): void {
  scope = next
}

export function setPersistPaused(value: boolean): void {
  paused = value
}

export function pantryKeyFor(s: StoreScope): string {
  return s.kind === 'demo' ? DEMO_PANTRY_KEY : `pantry-cloud:${s.userId}`
}

export function allergyKeyFor(s: StoreScope): string {
  return s.kind === 'demo' ? DEMO_ALLERGY_KEY : `pantry-allergy-cloud:${s.userId}`
}

function scopedStorage(keyFor: (s: StoreScope) => string): StateStorage {
  return {
    getItem: () => getStorage()?.getItem(keyFor(scope)) ?? null,
    setItem: (_name, value) => {
      if (paused) return
      return getStorage()?.setItem(keyFor(scope), value)
    },
    removeItem: () => getStorage()?.removeItem(keyFor(scope)),
  }
}

export function pantryPersistStorage<S>() {
  return createJSONStorage<S>(() => scopedStorage(pantryKeyFor))
}

export function allergyPersistStorage<S>() {
  return createJSONStorage<S>(() => scopedStorage(allergyKeyFor))
}
