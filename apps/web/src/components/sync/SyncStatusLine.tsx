import { useDataMode, useSyncStatus } from '@pantry/data'
import { formatDistanceToNow } from 'date-fns'

function changes(n: number): string {
  return n === 1 ? '1 change' : `${n} changes`
}

/** One plain line saying where the data is saved and whether it is up to date */
export function SyncStatusLine({ className }: { className?: string }) {
  const mode = useDataMode()
  const { status, pending, lastError, lastHydratedAt } = useSyncStatus()

  // Demo mode looks as it always did: nothing syncs, so there is nothing to say
  if (mode === 'demo') return null

  let text: string
  if (status === 'syncing') {
    text = 'Syncing with your household…'
  } else if (status === 'offline') {
    text = pending > 0
      ? `Offline. ${changes(pending)} will sync when you’re back online.`
      : 'Offline. Showing the data saved on this device.'
  } else if (status === 'error') {
    text = pending > 0 ? `${changes(pending)} not synced yet. ${lastError ?? ''}`.trim() : (lastError ?? 'Sync problem.')
  } else {
    text = lastHydratedAt
      ? `Synced with your household ${formatDistanceToNow(new Date(lastHydratedAt), { addSuffix: true })}.`
      : 'Synced with your household.'
  }

  return (
    <p className={className} role="status" aria-live="polite">
      {text}
    </p>
  )
}
