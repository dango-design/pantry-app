// Barcode lookup: the local cache first, then Open Food Facts. Works in the browser and in React
// Native, which both have fetch.
//
// Open Food Facts answers browser requests (access-control-allow-origin: *). USDA needs a key, so USDA
// lookups wait for the lookup-product Edge Function in step 3.
//
// This module has its own entry point (@pantry/data/allergyLookup), so the web app can keep the
// food-data fetchers out of its main bundle.

import { fetchOffProduct, type NormalizedProduct } from '@allergy/food-data'
import { parseBarcode, recordKey } from '@pantry/core/allergy/barcode'
import { useAllergyStore, recordsForGtin } from '../store/allergyStore'
import { getConfig } from '../config'
import type { StoredRecord } from '@pantry/core/allergy/types'

// The parsing lives in @pantry/core so the phone app can use it. Re-exported so existing imports keep working.
export { NotABarcodeError, parseBarcode, recordKey } from '@pantry/core/allergy/barcode'

/** Cached records younger than this are used without asking Open Food Facts again. */
const FRESH_MS = 30 * 24 * 60 * 60 * 1000

/** Open Food Facts allows 15 product reads a minute per IP (see packages/food-data/src/fetchers.ts). */
const OFF_READS_PER_MINUTE = 15
const recentOffReads: number[] = []

/** Sent as X-User-Agent, because browsers do not let a page set User-Agent. The contact comes from configurePantryData. */
export function offUserAgent(): string {
  return `PantryAllergyCheck/0.1 (${getConfig()?.offContactEmail || 'no contact set'})`
}

export interface LookupResult {
  /** 14 digits. */
  gtin: string
  /** In-store barcodes (prefixes 02, 04, 20-29): not a product identity. The engine says "ask staff". */
  storeMade: boolean
  records: StoredRecord[]
  /** True when the answer came from the cache because Open Food Facts could not be asked. */
  fromCacheOnly: boolean
  sourceErrors: string[]
}

function toStored(p: NormalizedProduct, gtin: string): StoredRecord {
  return { ...p, key: recordKey(p), gtin, fetchedAt: new Date().toISOString() }
}

function takeOffRead(): boolean {
  const now = Date.now()
  while (recentOffReads.length && now - recentOffReads[0]! > 60_000) recentOffReads.shift()
  if (recentOffReads.length >= OFF_READS_PER_MINUTE) return false
  recentOffReads.push(now)
  return true
}

/**
 * Look up a barcode. Not found is records = [], never an error. Results are cached in the allergy
 * store, so the pantry can show the same verdict later without asking again.
 */
export async function lookupProduct(raw: string, opts: { symbology?: string; force?: boolean } = {}): Promise<LookupResult> {
  const { gtin, storeMade } = parseBarcode(raw, opts.symbology)
  if (storeMade) return { gtin, storeMade: true, records: [], fromCacheOnly: false, sourceErrors: [] }

  const store = useAllergyStore.getState()
  const cached = recordsForGtin(store.products, gtin)
  const fresh = cached.length > 0 && cached.every((r) => Date.now() - Date.parse(r.fetchedAt) < FRESH_MS)
  if (fresh && !opts.force) return { gtin, storeMade: false, records: cached, fromCacheOnly: false, sourceErrors: [] }

  if (!takeOffRead()) {
    const message = 'Open Food Facts allows 15 lookups a minute. Wait a minute and try again.'
    return { gtin, storeMade: false, records: cached, fromCacheOnly: true, sourceErrors: [message] }
  }
  try {
    const off = await fetchOffProduct(gtin, { userAgent: offUserAgent(), userAgentHeader: 'X-User-Agent', timeoutMs: 8000 })
    const records = off ? [toStored(off, gtin)] : []
    store.cacheRecords(records)
    // Keep household photo records (step 3) next to the fresh database records.
    const others = cached.filter((c) => !records.some((r) => r.key === c.key) && c.source === 'household_photo')
    return { gtin, storeMade: false, records: [...records, ...others], fromCacheOnly: false, sourceErrors: [] }
  } catch (e) {
    return { gtin, storeMade: false, records: cached, fromCacheOnly: true, sourceErrors: [(e as Error).message] }
  }
}
