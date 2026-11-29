// How this phone shows the Pantry tab: how "Everything" is grouped, and which groups
// are open. Saved in AsyncStorage on its own key. These are display choices for one
// device, so they are kept apart from the pantry data and do not sync.

import { useCallback, useEffect, useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { groupStateKey, type Grouping } from '@pantry/core/pantryOverview'

const STORAGE_KEY = 'pantry-mobile-view'

interface ViewState {
  grouping: Grouping
  /** Keys from groupStateKey() for the groups that are open. Groups start closed. */
  openGroups: string[]
}

let state: ViewState = { grouping: 'place', openGroups: [] }
let loadStarted = false
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  return state
}

function save(next: ViewState) {
  state = next
  emit()
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {
    // A display choice that is not saved is not worth telling anyone about
  })
}

function load() {
  if (loadStarted) return
  loadStarted = true
  AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (!raw) return
      const saved = JSON.parse(raw) as Partial<ViewState>
      state = {
        grouping: saved.grouping === 'category' ? 'category' : 'place',
        openGroups: Array.isArray(saved.openGroups) ? saved.openGroups.filter((key) => typeof key === 'string') : [],
      }
      emit()
    })
    .catch(() => {})
}

export function usePantryView() {
  useEffect(load, [])
  const view = useSyncExternalStore(subscribe, getSnapshot)

  const setGrouping = useCallback((grouping: Grouping) => save({ ...state, grouping }), [])
  const setGroupOpen = useCallback((grouping: Grouping, groupKey: string, open: boolean) => {
    const key = groupStateKey(grouping, groupKey)
    const others = state.openGroups.filter((k) => k !== key)
    save({ ...state, openGroups: open ? [...others, key] : others })
  }, [])

  return { ...view, setGrouping, setGroupOpen }
}
