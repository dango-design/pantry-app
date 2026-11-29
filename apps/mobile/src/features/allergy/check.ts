// Looking up a barcode and recording the scan, shared by the Check screen and the product screen.
// It does what the web's CheckPage does in check(): lookupProduct, then addScan with the verdict for
// everyone in the household.
//
// This file imports the verdict engine and the dictionary. Only the lazily loaded allergy screens import it.

import { lookupProduct, type LookupResult } from '@pantry/data/allergyLookup'
import { useAllergyStore } from '@pantry/data'
import { productName } from '@pantry/core/allergy/products'
import { verdictFor } from '@pantry/core/allergy/verdict'

/** What a lookup said that the cached records alone do not tell the product screen. */
export interface LookupInfo {
  storeMade: boolean
  sourceErrors: string[]
  fromCacheOnly: boolean
}

// The last lookup for each barcode in this app session. The Check screen looks a barcode up before it
// opens the product screen; the product screen reads the answer here instead of asking again.
const lastLookup = new Map<string, LookupInfo>()

export function getLookupInfo(gtin: string): LookupInfo | undefined {
  return lastLookup.get(gtin)
}

/**
 * Look up a typed or scanned barcode and record it in recent checks. Throws NotABarcodeError (with a
 * message for the person) when the digits are not a product barcode. Not found is records = [], not an error.
 */
export async function checkBarcode(raw: string, opts: { symbology?: string; force?: boolean } = {}): Promise<LookupResult> {
  const r = await lookupProduct(raw, opts)
  lastLookup.set(r.gtin, { storeMade: r.storeMade, sourceErrors: r.sourceErrors, fromCacheOnly: r.fromCacheOnly })
  const found = productName(r.records)
  const { profiles, addScan } = useAllergyStore.getState()
  addScan({
    gtin: r.gtin,
    overall: verdictFor(r.gtin, r.records, profiles).overall,
    name: r.records.length > 0 ? found.name : null,
    brand: found.brand,
  })
  return r
}
