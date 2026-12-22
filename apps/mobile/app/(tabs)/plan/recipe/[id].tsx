// A recipe: what the pantry has and what is missing, steps, servings, when it is next planned, and
// actions to add missing items to the list, cook it, plan it, favorite, edit or delete it.
// Like the web recipe page. The servings stepper is phone-only: it scales the amounts shown and the
// amounts put on the shopping list.
// /plan/recipe/<id>?entry=<planned meal> when opened from the plan: it starts at that meal's servings,
// and "I made this" checks the meal off. Without `entry`, today's planned meal of the recipe is used.

import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { findMealToCook } from '@pantry/core/cooking'
import { todayDateString } from '@pantry/core/dates'
import { formatMealTime } from '@pantry/core/mealPlan'
import { countRequiredIngredients, matchRecipeToInventory } from '@pantry/core/recipeMatching'
import type { RecipeIngredient } from '@pantry/core'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  IconButton,
  ListRow,
  Screen,
  Snackbar,
  Stepper,
  Text,
  colors,
  confirmDialog,
  radii,
  showSnackbar,
  spacing,
} from '@/ui'
import {
  AddToPlanSheet,
  IngredientMatchList,
  IngredientRing,
  Meta,
  addIngredientsToList,
  capitalize,
  difficultyLabel,
  plural,
  removeFromList,
  servingsFactor,
} from '@/features/plan'

// Height of the footer bar, so the snackbar sits above it
const FOOTER_HEIGHT = 72

export default function RecipeScreen() {
  const { id, entry: entryId } = useLocalSearchParams<{ id: string; entry?: string }>()
  const recipe = usePantryStore((s) => s.recipes.find((r) => r.id === id))
  const inventory = usePantryStore((s) => s.inventory)
  const mealPlan = usePantryStore((s) => s.mealPlan)
  const toggleRecipeFavorite = usePantryStore((s) => s.toggleRecipeFavorite)
  const deleteRecipe = usePantryStore((s) => s.deleteRecipe)

  const [servings, setServings] = useState<number | null>(null)
  const [planSheetKey, setPlanSheetKey] = useState(0)
  const [showPlanSheet, setShowPlanSheet] = useState(false)

  const matchResult = useMemo(() => (recipe ? matchRecipeToInventory(recipe, inventory) : null), [recipe, inventory])

  // Ingredients in recipe order, each with whether the pantry has it
  const matches = useMemo(() => {
    if (!recipe || !matchResult) return []
    const all = [...matchResult.availableIngredients, ...matchResult.missingIngredients]
    return recipe.ingredients.map((ing) => all.find((m) => m.ingredient === ing)!).filter(Boolean)
  }, [recipe, matchResult])

  // The planned meal that "I made this" checks off
  const planEntry = useMemo(() => findMealToCook(mealPlan, id, entryId), [mealPlan, id, entryId])

  // Upcoming planned meals for this recipe
  const upcomingPlans = useMemo(() => {
    const today = todayDateString()
    return mealPlan
      .filter((e) => e.recipeId === id && e.status === 'planned' && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [mealPlan, id])

  if (!recipe || !matchResult) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Recipe' }} />
        <EmptyState
          icon="restaurant-outline"
          title="Recipe not found"
          message="It may have been deleted."
          action={{ label: 'Go to recipes', onPress: () => router.replace('/plan/recipes') }}
        />
      </Screen>
    )
  }

  const shownServings = servings ?? planEntry?.servings ?? recipe.servings ?? 1
  const factor = servingsFactor(recipe, shownServings)
  // Says why the amounts differ from the recipe's own
  const servingsLabel =
    planEntry && shownServings === planEntry.servings
      ? `For ${formatMealTime(planEntry.date, planEntry.slot)}`
      : recipe.servings && shownServings !== recipe.servings
        ? `Scaled from ${recipe.servings}`
        : 'Servings'
  const { have, total } = countRequiredIngredients(matchResult)
  const requiredMissing = matchResult.missingIngredients.filter((m) => !m.ingredient.isOptional)

  const addToList = (ingredients: RecipeIngredient[]) => {
    const added = addIngredientsToList(
      ingredients.map((ing) => ({ name: ing.name, quantity: ing.quantity * factor, unit: ing.unit }))
    )
    const message =
      added.length === 1 ? `${added[0].name} added to your shopping list` : `Added ${plural(added.length, 'item')} to your shopping list`
    showSnackbar(message, { undo: () => removeFromList(added) })
  }

  const handleDelete = async () => {
    const ok = await confirmDialog({
      title: 'Delete recipe',
      message: `Are you sure you want to delete "${recipe.name}"? This cannot be undone.`,
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    const recipeId = recipe.id
    router.back()
    deleteRecipe(recipeId)
  }

  const openPlanSheet = () => {
    setPlanSheetKey((k) => k + 1)
    setShowPlanSheet(true)
  }

  const prepCook = [
    recipe.prepTimeMinutes ? `${recipe.prepTimeMinutes}m prep` : '',
    recipe.cookTimeMinutes ? `${recipe.cookTimeMinutes}m cook` : '',
  ]
    .filter(Boolean)
    .join(' + ')

  return (
    <View style={styles.fill}>
      <Stack.Screen
        options={{
          title: 'Recipe',
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton
                icon={recipe.isFavorite ? 'heart' : 'heart-outline'}
                color={recipe.isFavorite ? colors.danger : colors.text}
                accessibilityLabel={recipe.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                onPress={() => toggleRecipeFavorite(recipe.id)}
              />
              <IconButton
                icon="create-outline"
                accessibilityLabel="Edit recipe"
                onPress={() => router.push({ pathname: '/plan/recipe/edit', params: { id: recipe.id } })}
              />
              <IconButton icon="trash-outline" accessibilityLabel="Delete recipe" onPress={handleDelete} />
            </View>
          ),
        }}
      />

      <Screen
        footer={
          <View style={styles.footer}>
            {requiredMissing.length > 0 && (
              <Button
                title={`Add missing (${requiredMissing.length})`}
                icon="cart-outline"
                variant="secondary"
                onPress={() => addToList(requiredMissing.map((m) => m.ingredient))}
                style={styles.footerButton}
                fullWidth
              />
            )}
            <Button
              title="I made this"
              icon="flame-outline"
              onPress={() =>
                router.push({
                  pathname: '/plan/recipe/cook',
                  params: { id: recipe.id, servings: String(shownServings), ...(planEntry && { entry: planEntry.id }) },
                })
              }
              style={styles.footerButton}
              fullWidth
            />
          </View>
        }
      >
        {/* Name, description, times, tags, and how much the pantry covers */}
        <Card>
          <View style={styles.hero}>
            <Text variant="heading">{recipe.name}</Text>
            {recipe.description ? (
              <Text variant="body" tone="secondary">
                {recipe.description}
              </Text>
            ) : null}
            <View style={styles.meta}>
              {prepCook ? <Meta icon="time-outline" label={prepCook} /> : null}
              {recipe.servings ? <Meta icon="people-outline" label={plural(recipe.servings, 'serving')} /> : null}
              {recipe.difficulty ? <Meta icon="restaurant-outline" label={difficultyLabel(recipe.difficulty)} /> : null}
            </View>
            {(recipe.cuisine || recipe.tags.length > 0) && (
              <View style={styles.tags}>
                {recipe.cuisine ? <Badge label={recipe.cuisine} tone="info" /> : null}
                {recipe.tags.map((tag) => (
                  <Badge key={tag} label={tag} />
                ))}
              </View>
            )}
            <View style={styles.ringRow}>
              <IngredientRing have={have} total={total} size={44} />
              <Text variant="body" tone="secondary" style={styles.fill}>
                {have >= total ? 'All ingredients in your pantry' : `${have} of ${total} ingredients in your pantry`}
              </Text>
            </View>
            {recipe.timesCooked > 0 && (
              <Text variant="caption" tone="subtle">
                Cooked {plural(recipe.timesCooked, 'time')}
                {recipe.lastCookedAt ? ` · Last: ${new Date(recipe.lastCookedAt).toLocaleDateString()}` : ''}
              </Text>
            )}
          </View>
        </Card>

        {/* When it is next planned (opens that week), and a way to plan it */}
        <Card padded={false}>
          <View style={styles.planRow}>
            <View style={styles.planIcon}>
              <Icon name="calendar-outline" size={20} color={colors.info} />
            </View>
            <View style={styles.fill}>
              {upcomingPlans.length > 0 ? (
                <ListRow
                  title={capitalize(formatMealTime(upcomingPlans[0].date, upcomingPlans[0].slot))}
                  subtitle={`${upcomingPlans.length > 1 ? `+${upcomingPlans.length - 1} more · ` : ''}View in plan`}
                  onPress={() => router.dismissTo({ pathname: '/plan', params: { week: upcomingPlans[0].date } })}
                  chevron={false}
                />
              ) : (
                <ListRow title="Not planned" subtitle="Pick a day" />
              )}
            </View>
            <Button
              title={upcomingPlans.length > 0 ? 'Plan again' : 'Add to plan'}
              icon="add"
              variant="secondary"
              size="sm"
              onPress={openPlanSheet}
              style={styles.planButton}
            />
          </View>
        </Card>

        {/* Ingredients with have/missing, scaled to the chosen servings */}
        <Card>
          <View style={styles.cardTitleRow}>
            <Text variant="subheading" style={styles.fill}>
              Ingredients ({recipe.ingredients.length})
            </Text>
          </View>
          {recipe.servings || planEntry ? (
            <View style={styles.servingsRow}>
              <Text variant="body" tone="secondary" style={styles.fill}>
                {servingsLabel}
              </Text>
              <Stepper
                value={shownServings}
                onChange={setServings}
                min={1}
                max={40}
                label="Servings"
                formatValue={(n) => plural(n, 'serving')}
              />
            </View>
          ) : null}
          {matches.length === 0 ? (
            <Text variant="body" tone="secondary">
              No ingredients yet.
            </Text>
          ) : (
            <IngredientMatchList matches={matches} factor={factor} onAddToList={(ing) => addToList([ing])} />
          )}
        </Card>

        <Card>
          <Text variant="subheading" style={styles.cardTitle}>
            Instructions
          </Text>
          {recipe.instructions.length === 0 ? (
            <Text variant="body" tone="secondary">
              No steps yet.
            </Text>
          ) : (
            <View style={styles.steps}>
              {recipe.instructions.map((step, index) => (
                <View key={index} style={styles.step}>
                  <View style={styles.stepNumber}>
                    <Text variant="caption" style={styles.stepNumberText}>
                      {index + 1}
                    </Text>
                  </View>
                  <Text variant="body" style={styles.stepText}>
                    {step}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        {recipe.notes ? (
          <Card>
            <Text variant="subheading" style={styles.cardTitle}>
              Notes
            </Text>
            <Text variant="body" tone="secondary">
              {recipe.notes}
            </Text>
          </Card>
        ) : null}
      </Screen>

      <Snackbar bottomOffset={FOOTER_HEIGHT} />

      <AddToPlanSheet
        key={planSheetKey}
        visible={showPlanSheet}
        recipe={recipe}
        onClose={() => setShowPlanSheet(false)}
        onAdded={(entry) => {
          setShowPlanSheet(false)
          showSnackbar(`Planned for ${formatMealTime(entry.date, entry.slot)}`, {
            undo: () => usePantryStore.getState().removeMealPlanEntry(entry.id),
          })
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', marginRight: -spacing[2] },
  footer: { flexDirection: 'row', gap: spacing[3] },
  footerButton: { flex: 1 },
  hero: { gap: spacing[2] },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing[3], rowGap: spacing[1] },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1.5] },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], marginTop: spacing[1] },
  planRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing[4], paddingRight: spacing[3] },
  planIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.lg,
    backgroundColor: colors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planButton: { flexShrink: 0 },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing[1] },
  cardTitle: { marginBottom: spacing[2] },
  servingsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginBottom: spacing[1] },
  steps: { gap: spacing[3] },
  step: { flexDirection: 'row', gap: spacing[3] },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontWeight: '600', color: colors.primary },
  stepText: { flex: 1, lineHeight: 21, paddingTop: 2 },
})
