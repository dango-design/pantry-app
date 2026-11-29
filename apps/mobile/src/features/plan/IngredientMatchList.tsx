// A recipe's ingredients with a check for the ones in the pantry and a cross for the missing ones.
// Missing required ingredients get a cart button. Like the web app's IngredientMatchList.

import { StyleSheet, View } from 'react-native'
import type { IngredientMatch } from '@pantry/core/recipeMatching'
import type { RecipeIngredient } from '@pantry/core'
import { Icon, IconButton, Text, colors, spacing } from '@/ui'
import { formatIngredient } from './recipeFormat'

export interface IngredientMatchListProps {
  /** In recipe order, each with whether the pantry has it */
  matches: IngredientMatch[]
  /** Scales the shown amounts for more or fewer servings */
  factor?: number
  onAddToList?: (ingredient: RecipeIngredient) => void
}

export function IngredientMatchList({ matches, factor = 1, onAddToList }: IngredientMatchListProps) {
  return (
    <View>
      {matches.map((match, index) => {
        const { ingredient, matched, isExpiring } = match
        const canAdd = !matched && !ingredient.isOptional && onAddToList
        return (
          <View key={index} style={styles.row}>
            <View style={[styles.status, { backgroundColor: matched ? colors.successSoft : colors.dangerSoft }]}>
              <Icon name={matched ? 'checkmark' : 'close'} size={13} color={matched ? colors.success : colors.danger} />
            </View>
            <Text
              variant="body"
              tone={matched ? 'default' : 'secondary'}
              style={styles.text}
              accessibilityLabel={`${formatIngredient(ingredient, factor)}, ${matched ? 'in your pantry' : 'missing'}`}
            >
              {formatIngredient(ingredient, factor)}
              {ingredient.preparation ? <Text tone="subtle"> ({ingredient.preparation})</Text> : null}
              {ingredient.isOptional ? <Text variant="caption" tone="subtle">{'  '}optional</Text> : null}
              {isExpiring ? <Text variant="caption" style={{ color: colors.warning }}>{'  '}expiring soon</Text> : null}
            </Text>
            {canAdd ? (
              <IconButton
                icon="cart-outline"
                size={20}
                accessibilityLabel={`Add ${ingredient.name} to shopping list`}
                onPress={() => onAddToList(ingredient)}
              />
            ) : (
              <View style={styles.spacer} />
            )}
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], minHeight: 40 },
  status: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, paddingVertical: spacing[1.5] },
  // Keeps rows the same width whether or not they have a cart button
  spacer: { width: 8 },
})
