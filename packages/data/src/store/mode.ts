// Which mode the data is in.
//   demo   no account: data lives on this device only
//   cloud  signed in: the household's data comes from Supabase and every
//          change goes back to it

import { create } from 'zustand'

export type DataMode = 'demo' | 'cloud'

interface ModeState {
  mode: DataMode
  userId: string | null
  householdId: string | null
}

export const useDataModeStore = create<ModeState>()(() => ({
  mode: 'demo',
  userId: null,
  householdId: null,
}))

export function getDataMode(): DataMode {
  return useDataModeStore.getState().mode
}

/** React hook: 'demo' or 'cloud'. */
export function useDataMode(): DataMode {
  return useDataModeStore((s) => s.mode)
}
