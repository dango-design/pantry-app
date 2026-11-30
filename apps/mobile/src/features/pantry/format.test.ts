import { describe, expect, it, vi } from 'vitest'
import type { StockInfo } from '@pantry/core/stock'

const router = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock('expo-router', () => ({ router }))

import { locationLabel, longDate, openStaple, shortDate, stepFor, unitShortLabel, describeProductStock, ROLE_OPTIONS } from './format'

describe('dates', () => {
  it('formats a short and a long date', () => {
    expect(shortDate('2026-12-05')).toBe('Sat, Dec 5')
    expect(longDate('2026-12-05')).toBe('Dec 5, 2026')
  })
})

describe('labels', () => {
  it('names a known storage place, and shows an unknown one as stored', () => {
    expect(locationLabel('refrigerator')).toBe('Refrigerator')
    expect(locationLabel('garage shelf')).toBe('garage shelf')
  })

  it('gives a unit its short label, and none for count', () => {
    expect(unitShortLabel('lb')).toBe('lb')
    expect(unitShortLabel('count')).toBe('')
  })

  it('has a label and description for every role', () => {
    expect(ROLE_OPTIONS.length).toBeGreaterThan(0)
    for (const option of ROLE_OPTIONS) {
      expect(option.label).toBeTruthy()
      expect(option.description).toBeTruthy()
    }
  })
})

describe('stepFor', () => {
  it.each([
    ['count', 1],
    ['g', 25],
    ['ml', 25],
    ['oz', 1],
    ['tbsp', 1],
    ['lb', 0.25],
    ['kg', 0.25],
    ['cup', 0.25],
  ] as const)('steps %s by %s', (unit, step) => {
    expect(stepFor(unit)).toBe(step)
  })
})

describe('describeProductStock', () => {
  const row = {
    id: 'row-1',
    name: 'Eggs',
    category: 'dairy',
    quantity: 6,
    quantityUnit: 'count',
    storageLocation: 'refrigerator',
    purchaseDate: '2026-11-20',
    expirationDate: '2026-12-10',
  }

  it('is undefined when there are no rows', () => {
    expect(describeProductStock({ items: [], unit: 'count', isEstimate: false } as unknown as StockInfo)).toBeUndefined()
  })

  it('starts with "About" for an estimate', () => {
    const counted = describeProductStock({ items: [row], unit: 'count', total: 6, isEstimate: false } as unknown as StockInfo)
    const estimated = describeProductStock({ items: [row], unit: 'count', total: 6, isEstimate: true } as unknown as StockInfo)
    expect(counted).toBeTruthy()
    expect(counted).not.toMatch(/^About/)
    expect(estimated).toBe(`About ${counted}`)
  })
})

describe('openStaple', () => {
  it('opens the "Keep in stock" screen for the product', () => {
    openStaple('Oat milk')
    expect(router.push).toHaveBeenCalledWith({ pathname: '/pantry/staple', params: { name: 'Oat milk' } })
  })
})
