import { syncNow } from '@pantry/data'

/**
 * Syncs when the browser comes back online or the tab becomes visible again.
 * The package cannot listen for these itself, because it has no DOM.
 */
export function watchConnection(): void {
  window.addEventListener('online', () => void syncNow())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
}
