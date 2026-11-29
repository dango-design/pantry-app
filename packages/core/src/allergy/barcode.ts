// Barcode parsing that needs no network and no store. The web app's lookup (apps/web/src/allergy/lookup.ts)
// uses these before it reads the cache or asks Open Food Facts.

import { normalizeGtin } from '@allergy/verdict-engine'
import type { StoredRecord } from './types'

export class NotABarcodeError extends Error {
  constructor() {
    super('That is not a product barcode. Check the digits and try again.')
  }
}

export function recordKey(r: Pick<StoredRecord, 'source' | 'sourceId'>): string {
  return `${r.source}:${r.sourceId ?? 'unknown'}`
}

/** Normalizes a typed or scanned barcode to 14 digits, or throws NotABarcodeError. */
export function parseBarcode(raw: string, symbology?: string): { gtin: string; storeMade: boolean } {
  const hint = symbology === 'upc_e' || symbology === 'ean8' ? symbology : undefined
  const info = normalizeGtin(raw, hint)
  if (!info || !info.valid) throw new NotABarcodeError()
  return { gtin: info.gtin14, storeMade: info.restrictedCirculation }
}
