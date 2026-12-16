import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoodItem, MealPlanEntry, Recipe, RecipeIngredient } from './types'
import { dateStringFromToday } from './dates'
import { findMealToCook, getCookAmounts, getPantryAmount } from './cooking'
import { matchRecipeToInventory } from './recipeMatching'

const NOW = new Date(2026, 10, 28, 12, 0, 0)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

function entry(id: string, overrides: Partial<MealPlanEntry> = {}): MealPlanEntry {
  return {
    id,
    date: dateStringFromToday(0),
    slot: 'dinner',
    recipeId: 'stir-fry',
    servings: 2,
    status: 'planned',
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  }
}

function item(name: string, overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id: `item-${name}`,
    householdId: 'household',
    name,
    category: 'other',
    quantity: 1,
    quantityUnit: 'count',
    originalQuantity: 1,
    storageLocation: 'pantry',
    purchaseDate: dateStringFromToday(-1),
    expirationDate: dateStringFromToday(30),
    expirationSource: 'calculated',
    freshnessScore: 100,
    tags: [],
    addedBy: 'user',
    addedVia: 'manual',
    status: 'active',
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    ...overrides,
  }
}

function ing(name: string, quantity: number, unit: RecipeIngredient['unit']): RecipeIngredient {
  return { name, quantity, unit, isOptional: false }
}

function recipe(ingredients: RecipeIngredient[]): Recipe {
  return {
    id: 'stir-fry',
    name: 'Stir-fry',
    ingredients,
    instructions: [],
    servings: 2,
    tags: [],
    dietaryInfo: [],
    isFavorite: false,
    timesCooked: 0,
    source: 'builtin',
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
  }
}

describe('findMealToCook', () => {
  it('picks the meal it was opened from, even on another day', () => {
    const plan = [entry('today'), entry('friday', { date: dateStringFromToday(3) })]
    expect(findMealToCook(plan, 'stir-fry', 'friday')?.id).toBe('friday')
  })

  it("falls back to today's earliest planned meal of the recipe", () => {
    const plan = [
      entry('dinner'),
      entry('lunch', { slot: 'lunch' }),
      entry('breakfast-other-recipe', { slot: 'breakfast', recipeId: 'pancakes' }),
    ]
    expect(findMealToCook(plan, 'stir-fry')?.id).toBe('lunch')
    expect(findMealToCook(plan, 'stir-fry', null)?.id).toBe('lunch')
    expect(findMealToCook(plan, 'stir-fry', 'deleted-meal')?.id).toBe('lunch')
  })

  it('skips meals already cooked or skipped, also the one it was opened from', () => {
    const plan = [
      entry('cooked', { slot: 'breakfast', status: 'cooked' }),
      entry('skipped', { slot: 'lunch', status: 'skipped' }),
      entry('dinner'),
    ]
    expect(findMealToCook(plan, 'stir-fry')?.id).toBe('dinner')
    expect(findMealToCook(plan, 'stir-fry', 'cooked')?.id).toBe('dinner')
  })

  it('does not guess a meal on another day, or of another recipe', () => {
    const plan = [
      entry('yesterday', { date: dateStringFromToday(-1) }),
      entry('tomorrow', { date: dateStringFromToday(1) }),
      entry('pancakes', { recipeId: 'pancakes' }),
    ]
    expect(findMealToCook(plan, 'stir-fry')).toBeUndefined()
    expect(findMealToCook(plan, 'stir-fry', 'pancakes')).toBeUndefined()
    expect(findMealToCook([], 'stir-fry')).toBeUndefined()
  })
})

describe('getPantryAmount', () => {
  const match = (ingredient: RecipeIngredient, matchedItem?: FoodItem) => ({
    ingredient,
    matched: matchedItem !== undefined,
    matchedItem,
  })

  it("converts to the pantry item's unit", () => {
    expect(getPantryAmount(match(ing('Chicken', 8, 'oz'), item('Chicken', { quantity: 2, quantityUnit: 'lb' })))).toBe(0.5)
  })

  it('scales the recipe, but never past what the pantry has', () => {
    const chicken = match(ing('Chicken', 1, 'lb'), item('Chicken', { quantity: 1.5, quantityUnit: 'lb' }))
    expect(getPantryAmount(chicken)).toBe(1)
    expect(getPantryAmount(chicken, 0.5)).toBe(0.5)
    expect(getPantryAmount(chicken, 2)).toBe(1.5)
  })

  it("is null when the units can't be compared or nothing matched", () => {
    expect(getPantryAmount(match(ing('Spinach', 2, 'cup'), item('Spinach', { quantityUnit: 'pack' })))).toBeNull()
    expect(getPantryAmount(match(ing('Spinach', 2, 'cup')))).toBeNull()
  })
})

describe('getCookAmounts', () => {
  it('fills what converts, leaves the rest empty, and leaves out missing ingredients', () => {
    const stirFry = recipe([ing('Soy sauce', 1, 'tbsp'), ing('Chicken', 1, 'lb'), ing('Spinach', 2, 'cup')])
    const inventory = [
      item('Chicken', { quantity: 3, quantityUnit: 'lb' }),
      item('Spinach', { quantityUnit: 'pack' }),
    ]
    const matches = matchRecipeToInventory(stirFry, inventory)
    expect(getCookAmounts(stirFry, matches)).toEqual({ 1: '1', 2: '' })
    expect(getCookAmounts(stirFry, matches, 2.5)).toEqual({ 1: '2.5', 2: '' })
  })
})
