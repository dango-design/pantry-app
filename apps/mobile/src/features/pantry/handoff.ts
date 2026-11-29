// Hands a result from one Pantry screen to the screen under it in the stack:
// - a barcode the scanner read, picked up by the Add screen
// - a photo or receipt to read, picked up by the Review screen
// A message for the screen below needs nothing here: call showSnackbar() from '@/ui' before
// router.back(), and the screen you land on shows it.
// Each value is taken once. They live in memory only, so they are gone if Android
// closes the app in the meantime; the screens handle that.

// ---------------------------------------------------------------------------
// Barcode scans
// ---------------------------------------------------------------------------

export interface ScanResult {
  /** 14 digits */
  gtin: string
  /** Set when a lookup found the product */
  name?: string
  brand?: string
  /** A category name from the lookup, when it gave one */
  category?: string
}

let pendingScan: ScanResult | null = null

export function leaveScan(result: ScanResult): void {
  pendingScan = result
}

export function takeScan(): ScanResult | null {
  const result = pendingScan
  pendingScan = null
  return result
}

// ---------------------------------------------------------------------------
// Photos and receipts to read
// ---------------------------------------------------------------------------

export type ImageKind = 'photo' | 'receipt'

let pendingImage: { kind: ImageKind; base64: string } | null = null

export function leaveImage(kind: ImageKind, base64: string): void {
  pendingImage = { kind, base64 }
}

export function takeImage(): { kind: ImageKind; base64: string } | null {
  const image = pendingImage
  pendingImage = null
  return image
}
