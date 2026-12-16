import { test, expect, signInDemo, type Page } from './fixtures'

// Cooking a planned meal. The demo plan has this recipe (it serves 3) for dinner today.
const RECIPE = 'Chicken Stir-Fry with Rice'

const mealOptions = (page: Page) => page.getByRole('button', { name: `Options for ${RECIPE}` })
const mealLink = (page: Page) => page.getByRole('button', { name: new RegExp(`^${RECIPE}`) })
const cookDialog = (page: Page) => page.getByRole('dialog', { name: 'I made this!' })

test.beforeEach(async ({ page }) => {
  await signInDemo(page)
  await page.goto('/plan')
})

test('marking a planned meal as cooked asks what was used, then checks it off', async ({ page }) => {
  await mealOptions(page).click()
  await page.getByRole('button', { name: 'Mark as cooked…' }).click()

  await expect(cookDialog(page)).toBeVisible()
  await expect(cookDialog(page).getByText(/^Dinner today, 3 servings\./)).toBeVisible()
  await cookDialog(page).getByRole('button', { name: 'Done cooking' }).click()
  await expect(cookDialog(page)).toBeHidden()
  await expect(page.getByText(`Marked "${RECIPE}" as cooked for dinner today`)).toBeVisible()

  // Back on the plan the meal is cooked, and the dialog does not open again
  await page.goBack()
  await expect(page).toHaveURL('/plan')
  await expect(mealLink(page)).toContainText('Cooked')
  await page.goForward()
  await expect(page.getByRole('heading', { level: 2, name: RECIPE })).toBeVisible()
  await expect(cookDialog(page)).toBeHidden()
})

test('cancelling leaves the meal planned', async ({ page }) => {
  await mealOptions(page).click()
  await page.getByRole('button', { name: 'Mark as cooked…' }).click()
  await cookDialog(page).getByRole('button', { name: 'Cancel' }).click()
  await page.goBack()
  await expect(mealLink(page)).not.toContainText('Cooked')
})

test('"I made this" uses the planned servings, and Undo puts the meal back', async ({ page }) => {
  // Plan it for 4 instead of 3
  const card = page.locator('div', { has: mealOptions(page) }).filter({ has: page.getByRole('button', { name: 'More servings' }) }).last()
  await card.getByRole('button', { name: 'More servings' }).click()
  await mealLink(page).click()

  await page.getByRole('button', { name: 'I made this' }).click()
  await expect(cookDialog(page).getByText(/^Dinner today, 4 servings\./)).toBeVisible()
  // 1 lb for 3 servings is 1.33 lb for 4
  await expect(cookDialog(page).getByText('1.33 lb Chicken Thighs')).toBeVisible()
  await expect(cookDialog(page).getByRole('spinbutton', { name: 'Amount of Chicken Thighs used, in lb' })).toHaveValue('1.33')
  await cookDialog(page).getByRole('button', { name: 'Done cooking' }).click()

  await page.getByRole('button', { name: 'Undo' }).click()
  await page.goBack()
  await expect(page).toHaveURL('/plan')
  await expect(mealLink(page)).not.toContainText('Cooked')
})

test("tonight's dinner on the pantry page checks off that meal", async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: `Tonight: ${RECIPE}` }).click()
  await page.getByRole('button', { name: 'I made this' }).click()
  await cookDialog(page).getByRole('button', { name: 'Done cooking' }).click()
  await expect(page.getByText(/as cooked for dinner today$/)).toBeVisible()

  // Nothing left to cook tonight
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Pantry' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Tonight:/ })).toBeHidden()
})
