import { describe, expect, it } from 'vitest'
import { CATEGORIES } from './constants'
import { contrastRatio } from './testContrast'

describe('CATEGORIES chipColor', () => {
  it.each(Object.entries(CATEGORIES))('%s: white chip text meets WCAG AA (4.5:1)', (_key, config) => {
    expect(contrastRatio('#FFFFFF', config.chipColor)).toBeGreaterThanOrEqual(4.5)
  })
})
