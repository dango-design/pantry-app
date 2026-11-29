// Pull-to-refresh state for lists: `refreshing` is true while syncNow() runs. Pass both to a FlatList or RefreshControl.

import { useCallback, useState } from 'react'
import { syncNow } from '@pantry/data'

export function useSyncRefresh(onRefresh: () => Promise<void> | void = syncNow) {
  const [refreshing, setRefreshing] = useState(false)
  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await onRefresh()
    } catch (error) {
      console.warn('Refresh failed:', error)
    } finally {
      setRefreshing(false)
    }
  }, [onRefresh])
  return { refreshing, onRefresh: refresh }
}
