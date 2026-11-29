// One "Suggested" row under the list: a staple or product that is low, out, or used up lately.
// Tapping it puts it on the list. Same wording and colors as the web app's suggestion buttons.

import { memo } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { formatQuantity } from '@pantry/core/mealPlan'
import type { RestockSuggestion } from '@pantry/core/stock'
import { Icon, Text, colors, fontSize, radii, spacing } from '@/ui'

interface RestockSuggestionRowProps {
  suggestion: RestockSuggestion
  onAdd: (suggestion: RestockSuggestion) => void
}

function RestockSuggestionRowView({ suggestion, onAdd }: RestockSuggestionRowProps) {
  const quantity =
    suggestion.quantity !== undefined && suggestion.quantity > 0
      ? suggestion.unit
        ? formatQuantity(suggestion.quantity, suggestion.unit)
        : String(suggestion.quantity)
      : undefined
  return (
    <View style={styles.clip}>
      <Pressable
        onPress={() => onAdd(suggestion)}
        accessibilityRole="button"
        accessibilityLabel={`Add ${suggestion.name} to shopping list. ${suggestion.detail}`}
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [styles.row, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <View style={styles.text}>
          <Text style={styles.name}>
            {suggestion.name}
            {quantity ? <Text style={styles.quantity}> ({quantity})</Text> : null}
          </Text>
          <Text variant="caption" style={{ color: suggestion.reason === 'out' ? colors.dangerText : colors.warning }}>
            {suggestion.detail}
          </Text>
        </View>
        <Icon name="add-circle-outline" size={24} color={colors.warning} />
      </Pressable>
    </View>
  )
}

export const RestockSuggestionRow = memo(RestockSuggestionRowView)

const styles = StyleSheet.create({
  clip: { borderRadius: radii.lg, overflow: 'hidden' },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    backgroundColor: colors.warningSoft,
  },
  pressed: { opacity: 0.8 },
  text: { flex: 1, gap: 2 },
  name: { ...fontSize.base, color: colors.text },
  quantity: { color: colors.textSecondary },
})
