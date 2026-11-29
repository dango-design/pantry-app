import { describe, expect, it } from 'vitest'
import type { Recipe } from '@pantry/core/types'
import { planRecipeSave, type RecipeFormFields } from './recipeFormSave'

const owner = { householdId: 'house-1', createdBy: 'user-1' }

const savedRecipe: Recipe = {
  id: 'recipe-1',
  householdId: 'house-1',
  name: 'Chili',
  description: 'Weeknight chili',
  ingredients: [{ name: 'beans', quantity: 2, unit: 'count', isOptional: false }],
  instructions: ['Cook it'],
  servings: 4,
  tags: ['dinner'],
  dietaryInfo: [],
  isFavorite: true,
  timesCooked: 7,
  lastCookedAt: '2026-11-20T18:00:00.000Z',
  rating: 5,
  source: 'imported',
  createdBy: 'user-2',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-11-20T18:00:00.000Z',
}

const editedFields: RecipeFormFields = {
  name: 'Smoky chili',
  description: undefined,
  ingredients: [{ name: 'beans', quantity: 3, unit: 'count', isOptional: false }],
  instructions: ['Cook it slowly'],
  servings: 6,
  tags: ['dinner', 'batch'],
  dietaryInfo: [],
}

describe('planRecipeSave', () => {
  it('sends only the form fields when editing', () => {
    const save = planRecipeSave(editedFields, 'recipe-1', owner)
    expect(save).toEqual({ kind: 'update', id: 'recipe-1', updates: editedFields })
  })

  it('keeps favorite, cooked count and other non-form fields after an edit', () => {
    const save = planRecipeSave(editedFields, 'recipe-1', owner)
    if (save.kind !== 'update') throw new Error('expected an update')

    // The store merges updates into the saved recipe the same way
    const result = { ...savedRecipe, ...save.updates }

    expect(result.isFavorite).toBe(true)
    expect(result.timesCooked).toBe(7)
    expect(result.lastCookedAt).toBe('2026-11-20T18:00:00.000Z')
    expect(result.rating).toBe(5)
    expect(result.source).toBe('imported')
    expect(result.createdBy).toBe('user-2')
    expect(result.householdId).toBe('house-1')
    expect(result.name).toBe('Smoky chili')
    expect(result.servings).toBe(6)
    expect(result.description).toBeUndefined()
  })

  it('gives a new recipe starting values', () => {
    const save = planRecipeSave(editedFields, undefined, owner)
    expect(save).toEqual({
      kind: 'add',
      recipe: {
        ...editedFields,
        householdId: 'house-1',
        isFavorite: false,
        timesCooked: 0,
        source: 'user',
        createdBy: 'user-1',
      },
    })
  })
})
