// Test helpers for the data layer (@pantry/data). Component tests use the real stores in demo
// mode, so screens read and write data exactly as they do on a phone with no account.
//
// The package does not export the stores that hold the data mode and the sync status: apps only
// read them. Tests import them by path to put the app in a given state, such as "signed in and offline".

import { act } from '@testing-library/react-native'
import { usePantryStore } from '@pantry/data'
import { INITIAL_SYNC_STATE, setSyncStatus, type SyncState } from '../../../packages/data/src/sync/status'
import { useDataModeStore } from '../../../packages/data/src/store/mode'

/** Makes the app behave as signed in to a household (cloud mode), without talking to Supabase */
export async function pretendSignedIn(): Promise<void> {
  await act(async () => {
    useDataModeStore.setState({ mode: 'cloud', userId: 'user-1', householdId: 'household-1' })
  })
}

/** Back to demo mode with an idle sync */
export async function resetDataMode(): Promise<void> {
  await act(async () => {
    useDataModeStore.setState({ mode: 'demo', userId: null, householdId: null })
    setSyncStatus({ ...INITIAL_SYNC_STATE })
  })
}

/** Sets what the sync engine reports. Await it: React Native Testing Library's act() is async. */
export async function setSync(patch: Partial<SyncState>): Promise<void> {
  await act(async () => setSyncStatus(patch))
}

/** The pantry store's current state */
export function pantry() {
  return usePantryStore.getState()
}
