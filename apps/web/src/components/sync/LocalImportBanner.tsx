import { useState } from 'react'
import { dismissLocalImport, importLocalData, useLocalImport, type LocalImportCounts } from '@pantry/data'
import { Button } from '@/components/common'

function describeCounts(counts: LocalImportCounts): string {
  const parts: string[] = []
  const add = (n: number, one: string, many: string) => {
    if (n > 0) parts.push(`${n} ${n === 1 ? one : many}`)
  }
  add(counts.inventory, 'pantry item', 'pantry items')
  add(counts.recipes, 'recipe', 'recipes')
  add(counts.shoppingList, 'list item', 'list items')
  add(counts.staples, 'staple', 'staples')
  add(counts.mealPlan, 'planned meal', 'planned meals')
  add(counts.allergyProfiles, 'allergy profile', 'allergy profiles')
  return parts.join(', ')
}

/**
 * Offers to copy data saved in this browser before sync into the household.
 * Shows only on the first sign-in to an empty household. The browser copy is
 * never deleted.
 */
export function LocalImportBanner() {
  const { available, counts, importing } = useLocalImport()
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  if (done) {
    return (
      <div role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">
        Added {done} to your household.
      </div>
    )
  }
  if (!available || !counts) return null

  const handleImport = async () => {
    setError(null)
    try {
      const added = await importLocalData()
      setDone(describeCounts(added) || 'your data')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import the data.')
    }
  }

  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
      <p className="font-medium">This browser has pantry data from before sync</p>
      <p className="mt-1">
        {describeCounts(counts)}. Add it to your household so it shows on all your devices? The copy in this browser stays as it is.
      </p>
      {error && <p className="mt-1 text-red-700">{error}</p>}
      <div className="mt-2 flex gap-2">
        <Button size="sm" onClick={handleImport} disabled={importing}>
          {importing ? 'Adding…' : 'Add to household'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void dismissLocalImport()} disabled={importing}>
          No thanks
        </Button>
      </div>
    </div>
  )
}
