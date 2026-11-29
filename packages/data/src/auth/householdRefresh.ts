// After joining or leaving a household, the person's household id changes.
// This asks the database for the current one and switches the synced data to it.

import { getSupabaseOrNull } from '../config'
import { enterCloudMode } from '../session'
import { useDataModeStore } from '../store/mode'

export async function refreshHousehold(): Promise<string | null> {
  const client = getSupabaseOrNull()
  const { userId } = useDataModeStore.getState()
  if (!client || !userId) return null
  const { data, error } = await client.rpc('ensure_user_setup')
  if (error) throw error
  if (typeof data === 'string') await enterCloudMode(userId, data)
  return typeof data === 'string' ? data : null
}
