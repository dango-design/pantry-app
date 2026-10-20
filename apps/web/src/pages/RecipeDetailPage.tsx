import { useEffect, useState, useMemo } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Heart, Clock, Users, ChefHat, Edit2, Trash2, CookingPot, ShoppingCart, CalendarDays, Plus } from 'lucide-react'
import { Button, Card, CardContent, Dialog, DialogActions, Snackbar } from '@/components/common'
import { IngredientMatchList, IngredientRing } from '@/components/recipes'
import { AddToPlanSheet } from '@/components/plan'
import { PageHeader, pageContainer } from '@/components/layout'
import { usePantryStore } from '@pantry/data'
import {
  countRequiredIngredients,
  matchRecipeToInventory,
  type IngredientMatch,
  type RecipeMatchResult,
} from '@pantry/core/recipeMatching'
import { convertQuantity, formatUnit, roundQuantity } from '@pantry/core/units'
import { cn } from '@/utils/cn'
import type { MealPlanEntry, QuantityUnit, Recipe } from '@pantry/core'
import { todayDateString } from '@pantry/core/dates'
import { MEAL_SLOTS, formatMealTime, getScaleFactor } from '@pantry/core/mealPlan'
import { CATEGORY_TONES } from '@pantry/core/constants'

// "dinner today" -> "Dinner today"
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

interface SnackbarState {
  open: boolean
  message: string
  undoAction?: () => void
}

// How much of the matched pantry item an ingredient uses, in the pantry item's unit,
// for `scale` times the recipe. null when the units can't be converted (e.g. 1 cup
// of spinach from a 1 pack item).
function getPantryAmount(match: IngredientMatch, scale = 1): number | null {
  if (!match.matchedItem) return null
  const converted = convertQuantity(
    match.ingredient.quantity * scale, match.ingredient.unit, match.matchedItem.quantityUnit
  )
  if (converted === null) return null
  return roundQuantity(Math.min(converted, match.matchedItem.quantity))
}

// Cook dialog amounts per ingredient index: prefilled only where the recipe unit converts
// to the pantry unit. Otherwise left empty so nothing is deducted by guesswork.
function getCookAmounts(recipe: Recipe, matchResult: RecipeMatchResult, scale: number): Record<number, string> {
  const amounts: Record<number, string> = {}
  for (const match of matchResult.availableIngredients) {
    const amount = getPantryAmount(match, scale)
    amounts[recipe.ingredients.indexOf(match.ingredient)] = amount === null ? '' : String(amount)
  }
  return amounts
}

// The planned meal that cooking this recipe checks off: the one passed in ?entry=<id>
// (from the plan), else today's earliest planned meal of this recipe.
function findPlanEntry(mealPlan: MealPlanEntry[], recipeId: string, entryId: string | null) {
  const planned = mealPlan.filter((e) => e.recipeId === recipeId && e.status === 'planned')
  const slotIndex = (e: MealPlanEntry) => MEAL_SLOTS.findIndex((s) => s.key === e.slot)
  const today = todayDateString()
  return (
    planned.find((e) => e.id === entryId) ??
    planned.filter((e) => e.date === today).sort((a, b) => slotIndex(a) - slotIndex(b))[0]
  )
}

export function RecipeDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    recipes, inventory, toggleRecipeFavorite, markRecipeCooked,
    deleteRecipe, consumeItem, addShoppingItem, updateItem, updateMealPlanEntry,
  } = usePantryStore()

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showCookDialog, setShowCookDialog] = useState(false)
  // Amount used per ingredient index, in the matched pantry item's unit
  const [usedAmounts, setUsedAmounts] = useState<Record<number, string>>({})
  const [snackbar, setSnackbar] = useState<SnackbarState>({ open: false, message: '' })
  const [showPlanSheet, setShowPlanSheet] = useState(false)
  const mealPlan = usePantryStore((state) => state.mealPlan)

  const recipe = useMemo(() => recipes.find((r) => r.id === id), [recipes, id])

  const matchResult = useMemo(() => {
    if (!recipe) return null
    return matchRecipeToInventory(recipe, inventory)
  }, [recipe, inventory])

  const entryParam = searchParams.get('entry')
  const planEntry = useMemo(
    () => (id ? findPlanEntry(mealPlan, id, entryParam) : undefined),
    [mealPlan, id, entryParam]
  )
  // Cooking for a planned meal uses that meal's servings
  const scale = recipe && planEntry ? getScaleFactor(planEntry, recipe) : 1

  // ?cook=1 (from "Mark as cooked" on the plan) opens the cook dialog, then drops the
  // param so going back or reloading doesn't reopen it. ?entry stays for "I made this".
  useEffect(() => {
    if (searchParams.get('cook') !== '1') return
    if (recipe && matchResult) {
      setUsedAmounts(getCookAmounts(recipe, matchResult, scale))
      setShowCookDialog(true)
    }
    const next = new URLSearchParams(searchParams)
    next.delete('cook')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams, recipe, matchResult, scale])

  // Upcoming planned meals for this recipe
  const upcomingPlans = useMemo(() => {
    const today = todayDateString()
    return mealPlan
      .filter((e) => e.recipeId === id && e.status === 'planned' && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [mealPlan, id])

  if (!recipe) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Recipe not found</p>
          <Button onClick={() => navigate('/recipes')}>Go to recipes</Button>
        </div>
      </div>
    )
  }

  const totalTime = (recipe.prepTimeMinutes || 0) + (recipe.cookTimeMinutes || 0)

  const handleDelete = () => {
    deleteRecipe(recipe.id)
    navigate('/recipes')
  }

  const handleOpenCookDialog = () => {
    if (!matchResult) return
    setUsedAmounts(getCookAmounts(recipe, matchResult, scale))
    setShowCookDialog(true)
  }

  const handleCook = () => {
    if (!matchResult) return

    // Quantities before cooking, for undo
    const previousQuantities = new Map<string, number>()

    // Deduct the amounts used from inventory
    for (const match of matchResult.availableIngredients) {
      if (!match.matchedItem) continue
      const amount = Number(usedAmounts[recipe.ingredients.indexOf(match.ingredient)])
      if (!(amount > 0)) continue
      if (!previousQuantities.has(match.matchedItem.id)) {
        previousQuantities.set(match.matchedItem.id, match.matchedItem.quantity)
      }
      consumeItem(match.matchedItem.id, amount)
    }

    markRecipeCooked(recipe.id)
    // Check off the planned meal this was cooked for
    const cookedEntry = planEntry
    if (cookedEntry) updateMealPlanEntry(cookedEntry.id, { status: 'cooked' })
    setShowCookDialog(false)

    setSnackbar({
      open: true,
      message: cookedEntry
        ? `Marked "${recipe.name}" as cooked for ${formatMealTime(cookedEntry.date, cookedEntry.slot)}`
        : `Marked "${recipe.name}" as cooked!`,
      undoAction: () => {
        // Restore consumed inventory items
        for (const [itemId, previousQuantity] of previousQuantities) {
          updateItem(itemId, { quantity: previousQuantity, status: 'active', consumedAt: undefined })
        }
        // Undo the cooked count
        usePantryStore.getState().updateRecipe(recipe.id, {
          timesCooked: Math.max(0, recipe.timesCooked),
          lastCookedAt: recipe.lastCookedAt,
        })
        // Put the meal back on the plan
        if (cookedEntry) updateMealPlanEntry(cookedEntry.id, { status: 'planned' })
      },
    })
  }

  const handleAddMissingToList = () => {
    if (!matchResult) return
    let count = 0
    for (const missing of matchResult.missingIngredients) {
      if (missing.ingredient.isOptional) continue
      addShoppingItem({
        shoppingListId: 'demo-list',
        name: missing.ingredient.name,
        quantity: missing.ingredient.quantity,
        quantityUnit: missing.ingredient.unit,
        isChecked: false,
        source: 'recipe',
        priority: 'normal',
      })
      count++
    }
    setSnackbar({
      open: true,
      message: `Added ${count} item${count !== 1 ? 's' : ''} to shopping list`,
    })
  }

  const handleAddSingleToList = (name: string, quantity: number, unit: string) => {
    addShoppingItem({
      shoppingListId: 'demo-list',
      name,
      quantity,
      quantityUnit: unit as QuantityUnit,
      isChecked: false,
      source: 'recipe',
      priority: 'normal',
    })
    setSnackbar({ open: true, message: `${name} added to shopping list` })
  }

  const requiredMissingCount = matchResult
    ? matchResult.missingIngredients.filter((m) => !m.ingredient.isOptional).length
    : 0

  // One row on small phones: labels never wrap, and the bar stays one 48px button tall.
  // "I made this" takes the full width when nothing is missing. On wider screens they sit in the hero card.
  const actionButtons = (
    <>
      {requiredMissingCount > 0 && (
        <Button
          onClick={handleAddMissingToList}
          variant="secondary"
          className="flex-1 md:flex-none min-w-0 h-12 md:h-11 px-3 md:px-5 whitespace-nowrap"
        >
          <ShoppingCart className="h-4 w-4 mr-1.5 flex-shrink-0" />
          Add missing ({requiredMissingCount})
        </Button>
      )}
      <Button
        onClick={handleOpenCookDialog}
        className="flex-1 md:flex-none min-w-0 h-12 md:h-11 px-3 md:px-5 whitespace-nowrap"
      >
        <CookingPot className="h-4 w-4 mr-1.5 flex-shrink-0" />
        I made this
      </Button>
    </>
  )

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Favorite, edit, and delete. Delete lives up here, away from "I made this". */}
      <PageHeader
        title="Recipe"
        width="regular"
        actions={
          <>
            <button
              onClick={() => toggleRecipeFavorite(recipe.id)}
              aria-label={recipe.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              aria-pressed={recipe.isFavorite}
              className="p-2 rounded-full text-gray-500 hover:text-red-500 hover:bg-gray-100"
            >
              <Heart
                className={cn('h-5 w-5', recipe.isFavorite && 'fill-red-500 text-red-500')}
              />
            </button>
            <button
              onClick={() => navigate(`/recipe/${recipe.id}/edit`)}
              aria-label="Edit recipe"
              className="p-2 rounded-full text-gray-500 hover:text-gray-700 hover:bg-gray-100"
            >
              <Edit2 className="h-5 w-5" />
            </button>
            <button
              onClick={() => setShowDeleteDialog(true)}
              aria-label="Delete recipe"
              className="p-2 rounded-full text-gray-500 hover:text-red-600 hover:bg-gray-100"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </>
        }
      />

      <div className={cn(pageContainer('regular'), 'py-4 space-y-4 pb-32 md:py-6 md:pb-10')}>
        {/* Hero section */}
        <Card>
          <CardContent className="p-4">
            <h2 className="text-xl font-bold text-gray-900">{recipe.name}</h2>
            {recipe.description && (
              <p className="text-sm text-gray-500 mt-1">{recipe.description}</p>
            )}

            {/* Metadata */}
            <div className="flex flex-wrap items-center gap-3 mt-3 text-sm text-gray-600">
              {totalTime > 0 && (
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  {recipe.prepTimeMinutes ? `${recipe.prepTimeMinutes}m prep` : ''}
                  {recipe.prepTimeMinutes && recipe.cookTimeMinutes ? ' + ' : ''}
                  {recipe.cookTimeMinutes ? `${recipe.cookTimeMinutes}m cook` : ''}
                </span>
              )}
              {recipe.servings && (
                <span className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {recipe.servings} servings
                </span>
              )}
              {recipe.difficulty && (
                <span className="flex items-center gap-1">
                  <ChefHat className="h-4 w-4" />
                  {recipe.difficulty.charAt(0).toUpperCase() + recipe.difficulty.slice(1)}
                </span>
              )}
            </div>

            {/* Tags */}
            {(recipe.cuisine || recipe.tags.length > 0) && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {recipe.cuisine && (
                  <span className="px-2 py-0.5 bg-primary-soft text-primary rounded-full text-xs font-medium">
                    {recipe.cuisine}
                  </span>
                )}
                {recipe.tags.map((tag) => (
                  <span key={tag} className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* How many required ingredients are in the pantry (the list below shows which) */}
            {matchResult && (() => {
              const { have, total } = countRequiredIngredients(matchResult)
              return (
                <div className="mt-3 flex items-center gap-3">
                  <IngredientRing have={have} total={total} size={44} />
                  <p className="text-sm text-gray-600">
                    {have >= total ? 'All ingredients in your pantry' : `${have} of ${total} ingredients in your pantry`}
                  </p>
                </div>
              )
            })()}

            {recipe.timesCooked > 0 && (
              <p className="text-xs text-gray-400 mt-2">
                Cooked {recipe.timesCooked} time{recipe.timesCooked !== 1 ? 's' : ''}
                {recipe.lastCookedAt && ` · Last: ${new Date(recipe.lastCookedAt).toLocaleDateString()}`}
              </p>
            )}

            {/* Wider screens: the actions sit here instead of in a bar along the bottom */}
            <div className="hidden md:flex gap-3 mt-4">{actionButtons}</div>
          </CardContent>
        </Card>

        {/* Desktop: plan and ingredients beside the instructions */}
        <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-4 lg:items-start">
          <div className="space-y-4">

            {/* Meal plan: when this recipe is next planned (links to that week), and a way to plan it */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: CATEGORY_TONES.dairy.tint, color: CATEGORY_TONES.dairy.ink }}
                  >
                    <CalendarDays className="h-5 w-5" />
                  </span>
                  {upcomingPlans.length > 0 ? (
                    <button
                      onClick={() => navigate(`/plan?week=${upcomingPlans[0].date}`)}
                      className="flex-1 min-w-0 text-left"
                    >
                      {/* Short enough to sit beside the button on a 360px phone; wraps rather than truncates */}
                      <span className="block font-medium text-gray-900">
                        {capitalize(formatMealTime(upcomingPlans[0].date, upcomingPlans[0].slot))}
                      </span>
                      <span className="block text-sm text-gray-500">
                        {upcomingPlans.length > 1 && `+${upcomingPlans.length - 1} more · `}View in plan ›
                      </span>
                    </button>
                  ) : (
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900">Not planned</p>
                      <p className="text-sm text-gray-500">Pick a day</p>
                    </div>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowPlanSheet(true)}
                    className="flex-shrink-0 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    {upcomingPlans.length > 0 ? 'Plan again' : 'Add to plan'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Ingredients */}
            <Card>
              <CardContent className="p-4">
                <h3 className="font-semibold text-gray-900 mb-3">
                  Ingredients ({recipe.ingredients.length})
                </h3>
                {matchResult && (
                  <IngredientMatchList
                    available={matchResult.availableIngredients}
                    missing={matchResult.missingIngredients}
                    onAddToList={handleAddSingleToList}
                  />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            {/* Instructions */}
            <Card>
              <CardContent className="p-4">
                <h3 className="font-semibold text-gray-900 mb-3">Instructions</h3>
                <ol className="space-y-3">
                  {recipe.instructions.map((step, index) => (
                    <li key={index} className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 bg-primary-muted text-primary rounded-full flex items-center justify-center text-xs font-medium">
                        {index + 1}
                      </span>
                      <p className="text-sm text-gray-700 leading-relaxed pt-0.5">{step}</p>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>

            {/* Notes */}
            {recipe.notes && (
              <Card>
                <CardContent className="p-4">
                  <h3 className="font-semibold text-gray-900 mb-2">Notes</h3>
                  <p className="text-sm text-gray-600">{recipe.notes}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Phones: the actions in a bar along the bottom */}
      <div
        className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4"
        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
      >
        <div className="flex gap-3 max-w-lg mx-auto">{actionButtons}</div>
      </div>

      {/* Delete Dialog */}
      <Dialog
        open={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        title="Delete recipe"
        description={`Are you sure you want to delete "${recipe.name}"? This cannot be undone.`}
      >
        <DialogActions>
          <Button variant="secondary" onClick={() => setShowDeleteDialog(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete}>Delete</Button>
        </DialogActions>
      </Dialog>

      {/* Cook Dialog */}
      <Dialog
        open={showCookDialog}
        onClose={() => setShowCookDialog(false)}
        title="I made this!"
        description={
          (planEntry
            ? `${capitalize(formatMealTime(planEntry.date, planEntry.slot))}, ${planEntry.servings} serving${planEntry.servings !== 1 ? 's' : ''}. `
            : '') + "How much did you use? We'll deduct it from your pantry."
        }
      >
        <div className="space-y-1 max-h-80 overflow-y-auto">
          {recipe.ingredients.map((ingredient, index) => {
            const match = matchResult?.availableIngredients.find(
              (a) => a.ingredient === ingredient
            )
            const pantryItem = match?.matchedItem
            // Scaled to the planned meal's servings
            const ingredientLabel = `${roundQuantity(ingredient.quantity * scale)} ${ingredient.unit} ${ingredient.name}`

            if (!match || !pantryItem) {
              return (
                <div key={index} className="py-2 text-sm text-gray-400">
                  {ingredientLabel} (not in pantry)
                </div>
              )
            }

            const pantryUnit = formatUnit(pantryItem.quantityUnit)
            const isConvertible = getPantryAmount(match) !== null
            return (
              <div key={index} className="py-2">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900">{ingredientLabel}</p>
                    <p className="text-xs text-gray-500 truncate">
                      Pantry: {pantryItem.name} · {pantryItem.quantity} {pantryUnit}
                    </p>
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={pantryItem.quantity}
                    step="any"
                    placeholder="0"
                    value={usedAmounts[index] ?? ''}
                    onChange={(e) => setUsedAmounts({ ...usedAmounts, [index]: e.target.value })}
                    aria-label={`Amount of ${pantryItem.name} used, in ${pantryUnit}`}
                    className="w-20 px-2 py-1.5 border border-gray-300 rounded-lg text-base md:text-sm text-right focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                  <span className="w-10 text-sm text-gray-500">{pantryUnit}</span>
                </div>
                {!isConvertible && (
                  <p className="text-xs text-amber-700 mt-1">
                    Recipe is in {ingredient.unit}, pantry is in {pantryUnit}. Enter how much you used.
                  </p>
                )}
              </div>
            )
          })}
        </div>
        <DialogActions>
          <Button variant="secondary" onClick={() => setShowCookDialog(false)}>Cancel</Button>
          <Button onClick={handleCook}>Done cooking</Button>
        </DialogActions>
      </Dialog>

      {showPlanSheet && (
        <AddToPlanSheet
          recipe={recipe}
          onClose={() => setShowPlanSheet(false)}
          onAdded={(entry) => {
            setShowPlanSheet(false)
            setSnackbar({
              open: true,
              message: `Planned for ${formatMealTime(entry.date, entry.slot)}`,
              undoAction: () => usePantryStore.getState().removeMealPlanEntry(entry.id),
            })
          }}
        />
      )}

      <Snackbar
        open={snackbar.open}
        message={snackbar.message}
        onClose={() => setSnackbar({ open: false, message: '' })}
        onUndo={snackbar.undoAction}
      />
    </div>
  )
}
