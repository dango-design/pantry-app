// One recipe in the list: name, favorite heart, one line of description, time, difficulty, servings,
// cuisine, and a ring for how much of it the pantry covers. Tapping opens the recipe.

import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { countRequiredIngredients, type RecipeMatchResult } from '@pantry/core/recipeMatching'
import { Card, Icon, Text, colors, spacing, type IconName } from '@/ui'
import { IngredientRing } from './IngredientRing'
import { difficultyLabel, totalMinutes } from './recipeFormat'

export const RecipeCard = memo(function RecipeCard({ result }: { result: RecipeMatchResult }) {
  const { recipe } = result
  const time = totalMinutes(recipe)
  const { have, total } = countRequiredIngredients(result)

  return (
    <Card onPress={() => router.push(`/plan/recipe/${recipe.id}`)} accessibilityLabel={recipe.name}>
      <View style={styles.row}>
        <View style={styles.text}>
          <View style={styles.nameRow}>
            <Text variant="subheading" numberOfLines={1} style={styles.name}>
              {recipe.name}
            </Text>
            {recipe.isFavorite && <Icon name="heart" size={14} color={colors.danger} />}
          </View>
          {recipe.description ? (
            <Text variant="body" tone="secondary" numberOfLines={1}>
              {recipe.description}
            </Text>
          ) : null}
          <View style={styles.meta}>
            {time > 0 && <Meta icon="time-outline" label={`${time}m`} />}
            {recipe.difficulty && <Meta icon="restaurant-outline" label={difficultyLabel(recipe.difficulty)} />}
            {recipe.servings ? <Meta icon="people-outline" label={String(recipe.servings)} /> : null}
            {recipe.cuisine ? (
              <Text variant="caption" tone="subtle">
                {recipe.cuisine}
              </Text>
            ) : null}
          </View>
        </View>
        <IngredientRing have={have} total={total} />
      </View>
    </Card>
  )
})

export function Meta({ icon, label, color }: { icon: IconName; label: string; color?: string }) {
  return (
    <View style={styles.metaItem}>
      <Icon name={icon} size={13} color={color ?? colors.textSecondary} />
      <Text variant="caption" tone="secondary" style={color ? { color } : undefined}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  text: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[1.5] },
  name: { flexShrink: 1 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing[3], rowGap: 2, marginTop: spacing[1] },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
})
