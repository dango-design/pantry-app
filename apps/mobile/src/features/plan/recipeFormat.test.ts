import { describe, expect, it } from 'vitest'
import type { Recipe } from '@pantry/core'
import { servingsFactor } from './recipeFormat'

const serves = (servings?: number) => ({ servings }) as Recipe

describe('servingsFactor', () => {
  it("scales from the recipe's own servings", () => {
    expect(servingsFactor(serves(3), 3)).toBe(1)
    expect(servingsFactor(serves(3), 6)).toBe(2)
    expect(servingsFactor(serves(4), 1)).toBe(0.25)
  })

  it('treats a recipe without servings as one batch per serving, like the meal plan', () => {
    expect(servingsFactor(serves(), 1)).toBe(1)
    expect(servingsFactor(serves(), 4)).toBe(4)
  })
})
