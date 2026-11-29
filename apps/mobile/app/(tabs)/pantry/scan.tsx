// Scan a barcode to add an item: /pantry/scan. Opened from the Add screen, which
// gets the result when this screen closes. The screen is in src/features/pantry/BarcodeScanner.tsx.

import { BarcodeScanner } from '@/features/pantry'

export default function ScanScreen() {
  return <BarcodeScanner />
}
