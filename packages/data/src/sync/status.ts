// Sync status for the screens: what the sync is doing, how many changes are
// waiting, and the last problem.

import { create } from 'zustand'

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'error'

export interface SyncState {
  /**
   * idle     nothing waiting, or demo mode
   * syncing  loading the household or sending changes
   * offline  the last request did not reach Supabase; changes are kept and sent later
   * error    Supabase refused something (for example a table that is not created yet); changes are kept
   */
  status: SyncStatus
  /** Changes on this device not yet saved to Supabase */
  pending: number
  /** A plain-language description of the last problem, or null */
  lastError: string | null
  /** Tables the database does not have yet. Their data stays on this device until the migration is applied. */
  missingTables: string[]
  /** When the household's data was last loaded from Supabase (ISO time) */
  lastHydratedAt: string | null
}

export const INITIAL_SYNC_STATE: SyncState = {
  status: 'idle',
  pending: 0,
  lastError: null,
  missingTables: [],
  lastHydratedAt: null,
}

export const useSyncStatusStore = create<SyncState>()(() => ({ ...INITIAL_SYNC_STATE }))

/** React hook: the current sync status. */
export function useSyncStatus(): SyncState {
  return useSyncStatusStore()
}

export function getSyncStatus(): SyncState {
  return useSyncStatusStore.getState()
}

export function setSyncStatus(patch: Partial<SyncState>): void {
  useSyncStatusStore.setState(patch)
}
