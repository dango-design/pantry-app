import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { productKey, type ProductMemory } from '@pantry/core/stock'
import type { StoredRecord } from '@pantry/core/allergy/types'

const lookupBarcode = vi.hoisted(() => vi.fn())
// Only the barcode lookup is used here. Mocking the package keeps Supabase out of these tests.
vi.mock('@pantry/data', () => ({ lookupBarcode }))
vi.mock('expo-router', () => ({ router: { push: vi.fn() } }))
vi.mock('expo-image-picker', () => ({}))

import { fillFromScan, receiptPurchaseDate, scanFromEdgeFunction, scanFromRecords, symbologyHint, toDetectedReviewItem } from './smartAdd'

function memory(overrides: Partial<ProductMemory> & Pick<ProductMemory, 'name'>): ProductMemory {
  return {
    key: productKey(overrides.name),
    category: 'pantry',
    unit: 'count',
    usualQuantity: 1,
    storageLocation: 'pantry',
    shelfLifeDays: 0,
    shelfLifeFromUser: false,
    timesBought: 1,
    lastPurchased: '2026-10-01',
    isStaple: false,
    ...overrides,
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 10, 29, 12, 0))
})

afterEach(() => {
  vi.useRealTimers()
  lookupBarcode.mockReset()
})

describe('receiptPurchaseDate', () => {
  it('keeps a date from the last month', () => {
    expect(receiptPurchaseDate('2026-11-29')).toBe('2026-11-29')
    expect(receiptPurchaseDate('2026-11-10')).toBe('2026-11-10')
    expect(receiptPurchaseDate('2026-10-30')).toBe('2026-10-30')
  })

  it('uses today for a missing, malformed, future or old date', () => {
    expect(receiptPurchaseDate(undefined)).toBe('2026-11-29')
    expect(receiptPurchaseDate('11/20/2026')).toBe('2026-11-29')
    expect(receiptPurchaseDate('2026-12-01')).toBe('2026-11-29')
    expect(receiptPurchaseDate('2026-09-01')).toBe('2026-11-29')
  })
})

describe('symbologyHint', () => {
  it('maps expo-camera barcode types to parseBarcode hints', () => {
    expect(symbologyHint('upc_e')).toBe('upc_e')
    expect(symbologyHint('UPC-E')).toBe('upc_e')
    expect(symbologyHint('ean8')).toBe('ean8')
    expect(symbologyHint('EAN-8')).toBe('ean8')
    expect(symbologyHint('ean13')).toBeUndefined()
    expect(symbologyHint('qr')).toBeUndefined()
  })
})

describe('toDetectedReviewItem', () => {
  it('uses what was saved last time for a product bought before', () => {
    const saved = memory({ name: 'Oat milk', category: 'beverages', storageLocation: 'refrigerator', unit: 'count', usualQuantity: 2, brand: 'Oatly' })
    const row = toDetectedReviewItem({ name: 'Oat milk', category: 'dairy', quantity: 0, quantityUnit: 'count', confidence: 0.9 }, 3, [saved], '2026-11-29')
    expect(row).toMatchObject({
      id: 'detected-3',
      name: 'Oat milk',
      category: 'beverages',
      storageLocation: 'refrigerator',
      quantity: 2,
      brand: 'Oatly',
      purchaseDate: '2026-11-29',
      selected: true,
    })
    expect(row.expirationDate! > '2026-11-29').toBe(true)
  })

  it("uses the scan's category for a name the food table does not know", () => {
    const row = toDetectedReviewItem({ name: 'Qwzx blend', category: 'snacks', quantity: 1, quantityUnit: 'count', confidence: 0.9 }, 0, [], '2026-11-29')
    expect(row.category).toBe('snacks')
    expect(row.quantity).toBe(1)
  })
})

describe('scanFromRecords', () => {
  it('is just the barcode when nothing was found', () => {
    expect(scanFromRecords('00012345678905', [])).toEqual({ gtin: '00012345678905' })
  })

  it('takes the name, brand and category from the records', () => {
    const records = [
      { name: 'Frozen peas', brand: 'Green Giant', source: 'off', categories: ['en:frozen-foods', 'en:peas'] },
    ] as unknown as StoredRecord[]
    expect(scanFromRecords('00012345678905', records)).toEqual({
      gtin: '00012345678905',
      name: 'Frozen peas',
      brand: 'Green Giant',
      category: 'frozen',
    })
  })
})

describe('scanFromEdgeFunction', () => {
  it('fills the scan from a successful lookup', async () => {
    lookupBarcode.mockResolvedValue({ success: true, product: { name: 'Peanut butter', brand: 'Jif', category: 'pantry' } })
    await expect(scanFromEdgeFunction('00012345678905')).resolves.toEqual({
      gtin: '00012345678905',
      name: 'Peanut butter',
      brand: 'Jif',
      category: 'pantry',
    })
  })

  it('is just the barcode when the lookup found nothing or failed', async () => {
    lookupBarcode.mockResolvedValueOnce({ success: false })
    await expect(scanFromEdgeFunction('1')).resolves.toEqual({ gtin: '1' })

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    lookupBarcode.mockRejectedValueOnce(new Error('offline'))
    await expect(scanFromEdgeFunction('2')).resolves.toEqual({ gtin: '2' })
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('fillFromScan', () => {
  it('is undefined when the lookup found no name', () => {
    expect(fillFromScan({ gtin: '1' }, [], '2026-11-29')).toBeUndefined()
  })

  it("uses the product's labels for its category", () => {
    const fill = fillFromScan({ gtin: '1', name: 'Garden peas', category: 'en:frozen-foods' }, [], '2026-11-29')
    expect(fill).toMatchObject({ name: 'Garden peas', brand: '', category: 'frozen' })
    expect(fill!.expirationDate > '2026-11-29').toBe(true)
  })

  it('prefers what was saved last time over the labels', () => {
    const saved = memory({ name: 'Garden peas', category: 'produce', storageLocation: 'refrigerator', brand: 'Birds Eye' })
    const fill = fillFromScan({ gtin: '1', name: 'Garden peas', category: 'en:frozen-foods' }, [saved], '2026-11-29')
    expect(fill).toMatchObject({ category: 'produce', storageLocation: 'refrigerator', brand: 'Birds Eye' })
  })

  it('falls back to Pantry for an unknown product with no labels', () => {
    expect(fillFromScan({ gtin: '1', name: 'Qwzx blend' }, [], '2026-11-29')?.category).toBe('pantry')
  })
})
