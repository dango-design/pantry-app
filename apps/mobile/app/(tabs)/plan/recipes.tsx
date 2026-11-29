// The recipe list: search, quick filters (can cook, almost, quick, favorites), a filter sheet, and a
// ring on each card for how much of the recipe the pantry covers. Like the web Recipes page.
// Recipes that use food expiring soon come first, then the ones the pantry covers best.

import { useMemo, useState } from 'react'
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { usePantryStore } from '@pantry/data'
import { matchAllRecipes } from '@pantry/core/recipeMatching'
import { Chip, EmptyState, FAB, IconButton, Screen, SearchField, Snackbar, Text, colors, radii, screenPadding, spacing, useSyncRefresh } from '@/ui'
import {
  NO_FILTERS,
  QUICK_FILTERS,
  RecipeCard,
  RecipeFilterSheet,
  countActiveFilters,
  filterRecipes,
  type QuickFilter,
  type SheetFilters,
} from '@/features/plan'

export default function RecipesScreen() {
  const recipes = usePantryStore((s) => s.recipes)
  const inventory = usePantryStore((s) => s.inventory)
  const [query, setQuery] = useState('')
  const [quick, setQuick] = useState<QuickFilter>('all')
  const [filters, setFilters] = useState<SheetFilters>(NO_FILTERS)
  const [showFilters, setShowFilters] = useState(false)
  const { refreshing, onRefresh } = useSyncRefresh()

  const matched = useMemo(() => matchAllRecipes(recipes, inventory), [recipes, inventory])
  const results = useMemo(() => filterRecipes(matched, query, quick, filters), [matched, query, quick, filters])
  const activeCount = countActiveFilters(filters)

  return (
    <View style={styles.fill}>
      <Screen scroll={false} padded={false}>
        <View style={styles.top}>
          <SearchField value={query} onChangeText={setQuery} placeholder="Search recipes" />
          <View style={styles.filterRow}>
            <View>
              <IconButton
                icon="options-outline"
                accessibilityLabel={activeCount > 0 ? `Filters, ${activeCount} on` : 'Filters'}
                onPress={() => setShowFilters(true)}
              />
              {activeCount > 0 && (
                <View style={styles.countDot} pointerEvents="none">
                  <Text variant="caption" tone="inverse" style={styles.countText}>
                    {activeCount}
                  </Text>
                </View>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              {QUICK_FILTERS.map((chip) => (
                <Chip key={chip.key} label={chip.label} selected={quick === chip.key} onPress={() => setQuick(chip.key)} />
              ))}
            </ScrollView>
          </View>
        </View>

        <FlatList
          data={results}
          keyExtractor={(r) => r.recipe.id}
          renderItem={({ item }) => <RecipeCard result={item} />}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
          ListEmptyComponent={
            recipes.length === 0 ? (
              <EmptyState
                icon="restaurant-outline"
                title="No recipes yet"
                message="Add your first recipe to get started"
                action={{ label: 'Add recipe', onPress: () => router.push('/plan/recipe/edit') }}
              />
            ) : (
              <EmptyState icon="search-outline" title="No matching recipes" message="Try adjusting your filters" />
            )
          }
        />
      </Screen>

      <FAB label="New recipe" accessibilityLabel="New recipe" onPress={() => router.push('/plan/recipe/edit')} />
      <Snackbar bottomOffset={72} />

      <RecipeFilterSheet visible={showFilters} filters={filters} onChange={setFilters} onClose={() => setShowFilters(false)} />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    gap: spacing[1],
    paddingHorizontal: screenPadding,
    paddingTop: spacing[3],
    paddingBottom: spacing[1],
  },
  filterRow: { flexDirection: 'row', alignItems: 'center', marginLeft: -spacing[2] },
  chips: { gap: spacing[2], paddingRight: screenPadding, alignItems: 'center' },
  countDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  countText: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
  // Room at the bottom so the last card clears the add button
  list: { gap: spacing[3], paddingHorizontal: screenPadding, paddingTop: spacing[2], paddingBottom: 96 },
})
