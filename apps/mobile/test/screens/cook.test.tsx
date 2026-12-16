// "I made this" and the meal plan: cooking a planned meal takes its amounts out of the pantry and
// checks the meal off, from the plan's menu and from the recipe. Rendered through the real app.

import { act, screen, testRouter } from 'expo-router/testing-library'
import { userEvent } from '@testing-library/react-native'
import { usePantryStore } from '@pantry/data'
import { todayDateString } from '@pantry/core/dates'
import { hideSnackbar } from '@/ui'
import { openApp } from '../app'

const store = () => usePantryStore.getState()
const RECIPE_ID = 'cook-test-recipe'

afterEach(() => {
  hideSnackbar()
  store().disableDemoMode()
})

/** Opens the plan with one recipe (serves 2, uses 1 lb of 5 lb tofu) planned for 4 today */
async function openPlanWithMeal() {
  await openApp('/plan')
  const demoRecipe = store().recipes[0]
  const demoItem = store().inventory[0]
  await act(async () => {
    usePantryStore.setState({
      recipes: [
        {
          ...demoRecipe,
          id: RECIPE_ID,
          name: 'Dragon bowl',
          servings: 2,
          timesCooked: 0,
          lastCookedAt: undefined,
          ingredients: [{ name: 'Dragon Fruit', quantity: 1, unit: 'lb', isOptional: false }],
        },
      ],
      inventory: [
        { ...demoItem, id: 'dragon-fruit', name: 'Dragon Fruit', quantity: 5, quantityUnit: 'lb', status: 'active' },
      ],
      staples: [],
      mealPlan: [],
    })
    store().addMealPlanEntry({ date: todayDateString(), slot: 'dinner', recipeId: RECIPE_ID, servings: 4, status: 'planned' })
  })
}

const state = () => ({
  meal: store().mealPlan[0].status,
  dragonFruit: store().inventory[0].quantity,
  timesCooked: store().recipes[0].timesCooked,
})

const BEFORE = { meal: 'planned', dragonFruit: 5, timesCooked: 0 }
const COOKED = { meal: 'cooked', dragonFruit: 3, timesCooked: 1 }

test('"Mark as cooked" on the plan deducts the planned servings and checks the meal off', async () => {
  const user = userEvent.setup()
  await openPlanWithMeal()

  await user.press(await screen.findByRole('button', { name: 'Options for Dragon bowl' }))
  await user.press(await screen.findByText('Mark as cooked…'))
  expect(screen).toHavePathname('/plan/recipe/cook')
  expect(await screen.findByText('Dinner today, 4 servings')).toBeOnTheScreen()
  expect(screen.getByLabelText('Amount of Dragon Fruit used, in lb')).toHaveDisplayValue('2')
  // Nothing changes until you say you're done
  expect(state()).toEqual(BEFORE)

  await user.press(screen.getByRole('button', { name: 'Done cooking' }))
  expect(screen).toHavePathname('/plan')
  expect(state()).toEqual(COOKED)

  expect(await screen.findByText('Marked "Dragon bowl" as cooked for dinner today')).toBeOnTheScreen()
  await user.press(screen.getByRole('button', { name: 'Undo' }))
  expect(state()).toEqual(BEFORE)
})

test('a recipe opened from the plan starts at the planned servings and checks the meal off', async () => {
  const user = userEvent.setup()
  await openPlanWithMeal()

  await user.press(await screen.findByRole('button', { name: 'Open Dragon bowl' }))
  expect(screen).toHavePathname(`/plan/recipe/${RECIPE_ID}`)
  expect(await screen.findByText('For dinner today')).toBeOnTheScreen()

  await user.press(screen.getByRole('button', { name: 'I made this' }))
  await user.press(await screen.findByRole('button', { name: 'Done cooking' }))
  expect(state()).toEqual(COOKED)
})

test('cooking a recipe that is not planned today leaves the plan alone', async () => {
  const user = userEvent.setup()
  await openPlanWithMeal()
  await act(async () => store().updateMealPlanEntry(store().mealPlan[0].id, { date: '2020-01-06' }))

  await testRouter.push(`/plan/recipe/${RECIPE_ID}`)
  await user.press(await screen.findByRole('button', { name: 'I made this' }))
  await user.press(await screen.findByRole('button', { name: 'Done cooking' }))
  // The recipe's own 2 servings: 1 lb
  expect(state()).toEqual({ meal: 'planned', dragonFruit: 4, timesCooked: 1 })
  expect(await screen.findByText('Marked "Dragon bowl" as cooked!')).toBeOnTheScreen()
})
