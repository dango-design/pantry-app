// Finds what changed in a collection between two store states.
//
// The store's actions never change a row in place: a changed row is a new
// object, and an unchanged row keeps its object. So comparing by id and by
// object reference finds exactly the rows an action touched.

export interface CollectionDiff<T> {
  /** Rows that are new or changed. `isNew` is true when the id was not there before. */
  upserts: Array<{ item: T; isNew: boolean }>
  /** Ids that were there before and are gone now */
  deletes: string[]
}

export function diffCollection<T extends { id: string }>(prev: readonly T[], next: readonly T[]): CollectionDiff<T> {
  if (prev === next) return { upserts: [], deletes: [] }
  const before = new Map(prev.map((item) => [item.id, item]))
  const upserts: CollectionDiff<T>['upserts'] = []
  const seen = new Set<string>()
  for (const item of next) {
    seen.add(item.id)
    const old = before.get(item.id)
    if (old !== item) upserts.push({ item, isNew: old === undefined })
  }
  const deletes = prev.filter((item) => !seen.has(item.id)).map((item) => item.id)
  return { upserts, deletes }
}
