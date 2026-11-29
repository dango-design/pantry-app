// Adding items by photo, receipt or barcode: picking the image, turning scan results
// into review rows, and filling the form from a barcode lookup.

import { Alert, Linking } from 'react-native'
import { router } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { lookupBarcode, type DetectedItem, type ReceiptItem } from '@pantry/data'
import { dateStringFromToday, todayDateString } from '@pantry/core/dates'
import { getDefaultStorageLocation } from '@pantry/core/foodDatabase'
import { estimateExpiry, guessItem, parseCategory } from '@pantry/core/itemDefaults'
import type { ProductMemory } from '@pantry/core/stock'
import type { ReviewItem } from '@pantry/core/putAway'
import { parseUnit } from '@pantry/core/units'
import { productName } from '@pantry/core/allergy/products'
import { categoryFromLabels } from '@pantry/core/productCategory'
import type { StoredRecord } from '@pantry/core/allergy/types'
import type { FoodCategory, StorageLocation } from '@pantry/core'
import { leaveImage, type ImageKind, type ScanResult } from './handoff'

// ---------------------------------------------------------------------------
// Picking a photo
// ---------------------------------------------------------------------------

// JPEG quality for photos sent to the AI functions. Low enough to keep the upload
// to a few hundred KB to a couple of MB, high enough to read a receipt.
const PHOTO_QUALITY = 0.4

type PickResult = { base64: string } | { canceled: true } | { denied: true; canAskAgain: boolean } | { error: string }

async function pickImage(source: 'camera' | 'library'): Promise<PickResult> {
  try {
    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync()
      if (!permission.granted) return { denied: true, canAskAgain: permission.canAskAgain }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: PHOTO_QUALITY, exif: false }
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
    if (result.canceled) return { canceled: true }
    const base64 = result.assets[0]?.base64
    return base64 ? { base64 } : { error: 'Could not read that photo. Try another one.' }
  } catch (error) {
    console.warn('Photo pick failed:', error)
    return { error: 'Could not open the camera or photos. Try again.' }
  }
}

/**
 * Asks "Take a photo" or "Choose from photos", gets the image, and opens the review
 * screen, which reads it. Handles a camera permission that was refused.
 */
export function startImageAdd(kind: ImageKind): void {
  const title = kind === 'receipt' ? 'Scan a receipt' : 'Photo of groceries'
  const run = async (source: 'camera' | 'library') => {
    const result = await pickImage(source)
    if ('base64' in result) {
      leaveImage(kind, result.base64)
      router.push({ pathname: '/pantry/review', params: { kind } })
      return
    }
    if ('denied' in result) {
      Alert.alert(
        'Camera access is off',
        result.canAskAgain
          ? 'Pantry needs the camera to take the photo.'
          : 'Pantry needs the camera to take the photo. Turn it on in the phone settings for this app.',
        [
          { text: 'Cancel', style: 'cancel' },
          result.canAskAgain
            ? { text: 'Try again', onPress: () => run(source) }
            : { text: 'Open settings', onPress: () => Linking.openSettings() },
        ]
      )
      return
    }
    if ('error' in result) Alert.alert(title, result.error)
  }

  Alert.alert(title, kind === 'receipt' ? 'Take a photo of the whole receipt.' : 'Lay the items out so each label shows.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Choose from photos', onPress: () => run('library') },
    { text: 'Take a photo', onPress: () => run('camera') },
  ])
}

// ---------------------------------------------------------------------------
// Photo and receipt results as review rows
// ---------------------------------------------------------------------------

/**
 * A photo or receipt item as a review row, as the web app does it. A product bought
 * before gets what was saved last time. Otherwise the food table's category wins over
 * the scan's, so a name is filed the same way however it is added.
 */
export function toDetectedReviewItem(
  item: DetectedItem | ReceiptItem,
  index: number,
  memory: ProductMemory[],
  purchaseDate: string,
): ReviewItem {
  const guess = guessItem(item.name, memory)
  const scanned = parseCategory(item.category)
  const category = guess.source === 'none' && scanned ? scanned : guess.category
  const storageLocation = guess.source === 'none' ? getDefaultStorageLocation(item.name, category) : guess.storageLocation
  return {
    id: `detected-${index}`,
    name: item.name,
    category,
    quantity: item.quantity > 0 ? item.quantity : guess.quantity,
    quantityUnit: parseUnit(item.quantityUnit),
    storageLocation,
    brand: ('brand' in item ? item.brand : undefined) ?? guess.brand,
    purchaseDate,
    expirationDate: estimateExpiry(item.name, category, storageLocation, purchaseDate, memory).date,
    selected: true,
  }
}

/** The receipt's date when it reads as a day in the last month. A date in the future or long ago is more likely misread. */
export function receiptPurchaseDate(date: string | undefined): string {
  const today = todayDateString()
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return today
  return date <= today && date >= dateStringFromToday(-30) ? date : today
}

// ---------------------------------------------------------------------------
// Barcodes
// ---------------------------------------------------------------------------

/** expo-camera's barcode type as the symbology hint parseBarcode understands */
export function symbologyHint(type: string): string | undefined {
  const t = type.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (t.includes('upce')) return 'upc_e'
  if (t.includes('ean8')) return 'ean8'
  return undefined
}

/** A barcode result from Open Food Facts records (the same lookup the Check tab uses) */
export function scanFromRecords(gtin: string, records: StoredRecord[]): ScanResult {
  if (records.length === 0) return { gtin }
  const { name, brand } = productName(records)
  const category = records.map((record) => categoryFromLabels(record.categories)).find((found) => found !== undefined)
  return { gtin, name, brand: brand ?? undefined, category }
}

/** The pantry's own barcode lookup (an Edge Function). Signed in only. */
export async function scanFromEdgeFunction(gtin: string): Promise<ScanResult> {
  try {
    const result = await lookupBarcode(gtin)
    if (!result.success || !result.product?.name) return { gtin }
    const { product } = result
    return { gtin, name: product.name, brand: product.brand ?? undefined, category: product.category || undefined }
  } catch (error) {
    console.warn('Barcode lookup failed:', error)
    return { gtin }
  }
}

export interface BarcodeFill {
  name: string
  brand: string
  category: FoodCategory
  storageLocation: StorageLocation
  expirationDate: string
}

/**
 * Form values for a scanned product, as the web app's fillFromBarcode does it. A
 * product bought before gets what was saved last time. Otherwise the category comes
 * from the product's own labels, then from its name. Undefined when the lookup found
 * no name.
 */
export function fillFromScan(scan: ScanResult, memory: ProductMemory[], purchaseDate: string): BarcodeFill | undefined {
  if (!scan.name) return undefined
  const guess = guessItem(scan.name, memory)
  const labelled = scan.category ? parseCategory(scan.category) ?? categoryFromLabels(scan.category) : undefined
  const category: FoodCategory =
    guess.source === 'history' ? guess.category : labelled ?? (guess.source === 'food' ? guess.category : 'pantry')
  const storageLocation = guess.source === 'history' ? guess.storageLocation : getDefaultStorageLocation(scan.name, category)
  return {
    name: scan.name,
    brand: scan.brand ?? guess.brand ?? '',
    category,
    storageLocation,
    expirationDate: estimateExpiry(scan.name, category, storageLocation, purchaseDate, memory).date,
  }
}
