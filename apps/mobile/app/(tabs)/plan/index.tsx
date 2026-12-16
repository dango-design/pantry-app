// The week plan: a card per day with breakfast, lunch and dinner, previous and next week, tonight's
// dinner at the top, and "Shop for the week". Like the web Plan page, without drag and drop: meals
// move with the Move sheet from each meal's menu.
// /plan?week=yyyy-MM-dd opens the week that holds that date (the recipe page links here).
// The week starts on Monday, so when this week is shown the screen scrolls to today's card.

import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { StyleSheet, View, type ScrollView } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { isValid, parseISO } from 'date-fns'
import { usePantryStore } from '@pantry/data'
import { toLocalDateString, todayDateString } from '@pantry/core/dates'
import {
  buildShoppingPlan,
  formatMealTime,
  formatWeekRange,
  getDefaultServings,
  getShopTitle,
  getShoppableEntries,
  getSlotLabel,
  getWeekDates,
  getWeekStart,
  getWeekTitle,
  shiftWeek,
  toShoppingListItem,
  type ShopLine,
} from '@pantry/core/mealPlan'
import { matchRecipeToInventory, type RecipeMatchResult } from '@pantry/core/recipeMatching'
import type { MealPlanEntry, MealPlanStatus, MealSlot, Recipe } from '@pantry/core'
import { Button, Screen, Snackbar, showSnackbar, spacing } from '@/ui'
import {
  DayCard,
  MealActionsSheet,
  MoveMealSheet,
  RecipePickerSheet,
  ShopButton,
  ShopForWeekSheet,
  TonightBanner,
  WeekSwitcher,
  plural,
  type PickerTarget,
} from '@/features/plan'

const SLOT_ORDER: Record<MealSlot, number> = { breakfast: 0, lunch: 1, dinner: 2 }

function weekFromParam(param: string | undefined): Date {
  const parsed = param ? parseISO(param) : new Date()
  return getWeekStart(isValid(parsed) ? parsed : new Date())
}

export default function PlanScreen() {
  const mealPlan = usePantryStore((s) => s.mealPlan)
  const recipes = usePantryStore((s) => s.recipes)
  const inventory = usePantryStore((s) => s.inventory)
  const shoppingList = usePantryStore((s) => s.shoppingList)
  const addMealPlanEntry = usePantryStore((s) => s.addMealPlanEntry)
  const updateMealPlanEntry = usePantryStore((s) => s.updateMealPlanEntry)
  const removeMealPlanEntry = usePantryStore((s) => s.removeMealPlanEntry)
  const addShoppingItem = usePantryStore((s) => s.addShoppingItem)
  const removeShoppingItem = usePantryStore((s) => s.removeShoppingItem)

  // The shown week. A new ?week= param (from a recipe's "View in plan") switches to that week.
  const { week } = useLocalSearchParams<{ week?: string }>()
  const [weekStart, setWeekStart] = useState(() => weekFromParam(week))
  const [weekParam, setWeekParam] = useState(week)
  if (week !== weekParam) {
    setWeekParam(week)
    setWeekStart(weekFromParam(week))
  }

  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null)
  const [menuEntry, setMenuEntry] = useState<MealPlanEntry | null>(null)
  const [moveEntryTarget, setMoveEntryTarget] = useState<MealPlanEntry | null>(null)
  const [showShopSheet, setShowShopSheet] = useState(false)

  const today = todayDateString()
  const weekDates = useMemo(() => getWeekDates(weekStart), [weekStart])
  const isCurrentWeek = weekDates.includes(today)
  const shopTitle = getShopTitle(weekStart)

  const recipesById = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes])

  // Scroll to today's card once each time this week is shown. It needs two positions: the days
  // list inside the scroll view, and today's card inside the days list.
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const daysY = useRef<number | null>(null)
  const todayY = useRef<number | null>(null)
  const scrolledToToday = useRef(false)
  useEffect(() => {
    if (!isCurrentWeek) scrolledToToday.current = false
  }, [isCurrentWeek])
  const scrollToToday = () => {
    if (!isCurrentWeek || scrolledToToday.current || daysY.current === null || todayY.current === null) return
    scrolledToToday.current = true
    // On Monday today's card is already the first one; keep the week header in view
    if (today === weekDates[0]) return
    scrollRef.current?.scrollTo({ y: Math.max(0, daysY.current + todayY.current - spacing[3]), animated: false })
  }

  // Entries for each day of the shown week, by slot then by when they were added
  const entriesByDate = useMemo(() => {
    const byDate = new Map<string, MealPlanEntry[]>(weekDates.map((d) => [d, []]))
    for (const entry of mealPlan) {
      if (!recipesById.has(entry.recipeId)) continue
      byDate.get(entry.date)?.push(entry)
    }
    for (const entries of byDate.values()) {
      entries.sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot] || a.createdAt.localeCompare(b.createdAt))
    }
    return byDate
  }, [mealPlan, weekDates, recipesById])

  // Pantry match per planned recipe, for the "Need N items" hint
  const matchByRecipeId = useMemo(() => {
    const matches = new Map<string, RecipeMatchResult>()
    for (const entries of entriesByDate.values()) {
      for (const entry of entries) {
        const recipe = recipesById.get(entry.recipeId)
        if (recipe && !matches.has(recipe.id)) matches.set(recipe.id, matchRecipeToInventory(recipe, inventory))
      }
    }
    return matches
  }, [entriesByDate, recipesById, inventory])

  // What the rest of the week's meals need
  const shoppableEntries = useMemo(
    () => getShoppableEntries(mealPlan, weekDates, today).filter((e) => recipesById.has(e.recipeId)),
    [mealPlan, weekDates, today, recipesById]
  )
  const shopLines = useMemo(
    () => buildShoppingPlan(shoppableEntries, recipes, inventory, shoppingList),
    [shoppableEntries, recipes, inventory, shoppingList]
  )

  const shopSummary = (() => {
    if (shoppableEntries.length === 0) {
      return weekDates[6] < today ? 'This week is over' : 'Plan a meal to build your list'
    }
    const toBuy = shopLines.filter((l) => l.status === 'buy' && !l.optional).length
    const toCheck = shopLines.filter((l) => l.status === 'check').length
    const meals = `${plural(shoppableEntries.length, 'meal')} to go`
    if (toBuy > 0) return `${meals} · ${plural(toBuy, 'item')} to buy`
    if (toCheck > 0) return `${meals} · check ${toCheck} in your pantry`
    return `${meals} · nothing to buy`
  })()

  const handlePick = (recipe: Recipe, target: PickerTarget) => {
    const entry = addMealPlanEntry({
      date: target.date,
      slot: target.slot,
      recipeId: recipe.id,
      servings: getDefaultServings(recipe),
      status: 'planned',
    })
    setPickerTarget(null)
    showSnackbar(`${recipe.name} added to ${getSlotLabel(entry.slot).toLowerCase()}`, { undo: () => removeMealPlanEntry(entry.id) })
  }

  const handleRemove = (entry: MealPlanEntry) => {
    const removed = removeMealPlanEntry(entry.id)
    if (!removed) return
    const { date, slot, recipeId, servings, status } = removed
    showSnackbar(`${recipesById.get(recipeId)?.name ?? 'Meal'} removed from plan`, {
      undo: () => addMealPlanEntry({ date, slot, recipeId, servings, status }),
    })
  }

  // Move a meal to another day or slot. Skipped meals become planned again.
  const moveEntry = (entry: MealPlanEntry, date: string, slot: MealSlot) => {
    if (entry.date === date && entry.slot === slot) return
    const previous = { date: entry.date, slot: entry.slot, status: entry.status }
    updateMealPlanEntry(entry.id, { date, slot, status: 'planned' })
    showSnackbar(`Moved to ${formatMealTime(date, slot)}`, { undo: () => updateMealPlanEntry(entry.id, previous) })
  }

  const handleStatusChange = (entry: MealPlanEntry, status: MealPlanStatus) => {
    updateMealPlanEntry(entry.id, { status })
  }

  const handleAddToList = (lines: ShopLine[]) => {
    const added = lines.map((line) => addShoppingItem(toShoppingListItem(line)))
    setShowShopSheet(false)
    showSnackbar(`Added ${plural(added.length, 'item')} to your shopping list`, {
      undo: () => added.forEach((item) => removeShoppingItem(item.id)),
    })
  }

  // Stable, so the memoized day cards only redraw when their own meals change
  const openPicker = useCallback((date: string, slot: MealSlot) => setPickerTarget({ date, slot }), [])
  const changeServings = useCallback(
    (entry: MealPlanEntry, servings: number) => updateMealPlanEntry(entry.id, { servings }),
    [updateMealPlanEntry]
  )
  const openMenu = useCallback((entry: MealPlanEntry) => setMenuEntry(entry), [])

  const goToWeek = (start: Date) => {
    setWeekStart(start)
    // Keep a ?week= param in step with the shown week, so the param check above does not jump back
    if (week) router.setParams({ week: toLocalDateString(start) })
  }

  return (
    <View style={styles.fill}>
      <Screen scrollRef={scrollRef}>
        <WeekSwitcher
          title={getWeekTitle(weekStart)}
          range={formatWeekRange(weekStart)}
          isCurrentWeek={isCurrentWeek}
          onPrevious={() => goToWeek(shiftWeek(weekStart, -1))}
          onNext={() => goToWeek(shiftWeek(weekStart, 1))}
          onThisWeek={() => goToWeek(getWeekStart(new Date()))}
        />
        <TonightBanner />
        <ShopButton
          title={shopTitle}
          summary={shopSummary}
          disabled={shoppableEntries.length === 0}
          onPress={() => setShowShopSheet(true)}
        />
        {recipes.length === 0 && (
          <Button
            title="Add your first recipe"
            icon="book-outline"
            variant="secondary"
            onPress={() => router.push('/plan/recipe/edit')}
            fullWidth
          />
        )}
        <View
          style={styles.days}
          onLayout={(event) => {
            daysY.current = event.nativeEvent.layout.y
            scrollToToday()
          }}
        >
          {weekDates.map((date) => (
            <View
              key={date}
              onLayout={
                date === today
                  ? (event) => {
                      todayY.current = event.nativeEvent.layout.y
                      scrollToToday()
                    }
                  : undefined
              }
            >
              <DayCard
                date={date}
                today={today}
                entries={entriesByDate.get(date) ?? []}
                recipesById={recipesById}
                matchByRecipeId={matchByRecipeId}
                onAdd={openPicker}
                onServingsChange={changeServings}
                onOpenMenu={openMenu}
              />
            </View>
          ))}
        </View>
      </Screen>

      <Snackbar />

      <RecipePickerSheet target={pickerTarget} onClose={() => setPickerTarget(null)} onPick={handlePick} />

      <MealActionsSheet
        entry={menuEntry}
        recipe={menuEntry ? recipesById.get(menuEntry.recipeId) : undefined}
        onClose={() => setMenuEntry(null)}
        onCook={(entry) =>
          router.push({ pathname: '/plan/recipe/cook', params: { id: entry.recipeId, entry: entry.id } })
        }
        onStatusChange={handleStatusChange}
        onMoveToDate={(entry, date) => moveEntry(entry, date, entry.slot)}
        onOpenMove={setMoveEntryTarget}
        onRemove={handleRemove}
      />

      <MoveMealSheet
        entry={moveEntryTarget}
        recipe={moveEntryTarget ? recipesById.get(moveEntryTarget.recipeId) : undefined}
        onClose={() => setMoveEntryTarget(null)}
        onMove={(entry, date, slot) => {
          moveEntry(entry, date, slot)
          setMoveEntryTarget(null)
        }}
      />

      <ShopForWeekSheet
        visible={showShopSheet}
        title={shopTitle}
        mealCount={shoppableEntries.length}
        lines={shopLines}
        onClose={() => setShowShopSheet(false)}
        onConfirm={handleAddToList}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  days: { gap: spacing[3] },
})
