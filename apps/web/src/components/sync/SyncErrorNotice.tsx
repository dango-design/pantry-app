import { useState } from 'react'
import { X } from 'lucide-react'
import { useDataMode, useSyncStatus } from '@pantry/data'

/**
 * A small notice at the bottom of the screen when changes cannot be saved to
 * the household. It does not block anything: the changes stay on this device
 * and sync later. Closing it hides it until the problem changes.
 */
export function SyncErrorNotice() {
  const mode = useDataMode()
  const { status, pending, lastError } = useSyncStatus()
  const [dismissed, setDismissed] = useState<string | null>(null)

  if (mode !== 'cloud' || status !== 'error') return null
  const message = pending > 0
    ? `Some changes are saved on this device only for now. ${lastError ?? ''}`.trim()
    : (lastError ?? 'Some data could not sync.')
  if (dismissed === message) return null

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-40 mx-auto flex max-w-md items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 shadow md:bottom-4 md:left-auto md:right-4 md:mx-0 print:hidden"
    >
      <p className="flex-1">{message}</p>
      <button
        type="button"
        onClick={() => setDismissed(message)}
        aria-label="Hide sync notice"
        className="-m-1 p-1 text-amber-700 hover:text-amber-900"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
