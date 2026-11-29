// Keeps low staples on the shopping list, like the web app's useStapleAutoAdd
// (apps/web/src/hooks/useStapleAutoAdd.ts). The tabs layout runs it once for
// the whole app, so it runs whichever tab is open.
//
// It checks when the tabs open, when the pantry or the staples change, and
// when the app comes back to the foreground: an estimate goes down with time,
// so a staple can become low while the app is closed.
//
// syncStapleList only changes state when it has something to add or clear, so
// the first effect does not trigger itself.

import { useEffect } from 'react'
import { AppState } from 'react-native'
import { usePantryStore } from '@pantry/data'

export function useStapleAutoAdd(): void {
  const inventory = usePantryStore((state) => state.inventory)
  const staples = usePantryStore((state) => state.staples)
  const syncStapleList = usePantryStore((state) => state.syncStapleList)

  useEffect(() => {
    syncStapleList()
  }, [inventory, staples, syncStapleList])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncStapleList()
    })
    return () => subscription.remove()
  }, [syncStapleList])
}
