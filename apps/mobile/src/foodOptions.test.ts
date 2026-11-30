import { describe, expect, it } from 'vitest'
import { CATEGORIES, QUANTITY_UNITS, STORAGE_LOCATIONS } from '@pantry/core/constants'
import { CATEGORY_OPTIONS, STORAGE_OPTIONS, UNIT_OPTIONS } from './foodOptions'

describe('food choice lists', () => {
  it('has one category choice per category, with its label and color', () => {
    expect(CATEGORY_OPTIONS.map((option) => option.value)).toEqual(Object.keys(CATEGORIES))
    const dairy = CATEGORY_OPTIONS.find((option) => option.value === 'dairy')
    expect(dairy).toEqual({ value: 'dairy', label: 'Dairy', dotColor: CATEGORIES.dairy.color })
  })

  it('has one storage choice per place, with its label and color', () => {
    expect(STORAGE_OPTIONS.map((option) => option.value)).toEqual(Object.keys(STORAGE_LOCATIONS))
    const fridge = STORAGE_OPTIONS.find((option) => option.value === 'refrigerator')
    expect(fridge).toEqual({ value: 'refrigerator', label: 'Refrigerator', dotColor: STORAGE_LOCATIONS.refrigerator.color })
  })

  it('has one unit choice per unit, labelled in full and without a color', () => {
    expect(UNIT_OPTIONS.map((option) => option.value)).toEqual(Object.keys(QUANTITY_UNITS))
    expect(UNIT_OPTIONS.find((option) => option.value === 'lb')).toEqual({ value: 'lb', label: 'Pounds' })
  })

  it('gives every choice a label', () => {
    for (const option of [...CATEGORY_OPTIONS, ...STORAGE_OPTIONS, ...UNIT_OPTIONS]) {
      expect(option.label.trim()).not.toBe('')
    }
  })
})
