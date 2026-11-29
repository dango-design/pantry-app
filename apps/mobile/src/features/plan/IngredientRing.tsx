// How many of a recipe's required ingredients are in the pantry, as a small ring with "4/5" inside.
// It turns green with a check when nothing is missing. Like the web app's IngredientRing.
//
// Expo Go has no SVG here (react-native-svg is not installed), so the ring is drawn with Views:
// each half of the ring is a clipped circle whose border is colored on one half, then rotated.

import { StyleSheet, View, type ViewStyle } from 'react-native'
import { Icon, Text, colors } from '@/ui'

export interface IngredientRingProps {
  /** Required ingredients in the pantry */
  have: number
  /** Required ingredients in the recipe */
  total: number
  /** Diameter */
  size?: number
}

export function IngredientRing({ have, total, size = 40 }: IngredientRingProps) {
  const complete = have >= total
  const stroke = size >= 40 ? 4 : 3.5
  const fraction = total > 0 ? Math.min(have / total, 1) : 1
  const color = complete ? colors.success : colors.primary
  const half = size / 2

  // Clock angles, clockwise from 12 o'clock. The right half shows 0–180°, the left half 180–360°.
  const rightDegrees = Math.min(fraction, 0.5) * 360
  const leftDegrees = Math.max(fraction - 0.5, 0) * 360

  const circle: ViewStyle = {
    position: 'absolute',
    top: 0,
    width: size,
    height: size,
    borderRadius: half,
    borderWidth: stroke,
  }
  const halfClip: ViewStyle = { position: 'absolute', top: 0, width: half, height: size, overflow: 'hidden' }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={complete ? 'All ingredients in your pantry' : `${have} of ${total} ingredients in your pantry`}
      style={{ width: size, height: size }}
    >
      <View style={[circle, { left: 0, borderColor: colors.neutral[200] }]} />

      {rightDegrees > 0 && (
        <View style={[halfClip, { left: half }]}>
          {/* Colored on its left half (bottom and left borders after a 45° turn), then turned into view */}
          <View
            style={[
              circle,
              {
                left: -half,
                borderColor: 'transparent',
                borderBottomColor: color,
                borderLeftColor: color,
                transform: [{ rotate: `${45 + rightDegrees}deg` }],
              },
            ]}
          />
        </View>
      )}

      {leftDegrees > 0 && (
        <View style={[halfClip, { left: 0 }]}>
          {/* Colored on its right half (top and right borders after a 45° turn), then turned into view */}
          <View
            style={[
              circle,
              {
                left: 0,
                borderColor: 'transparent',
                borderTopColor: color,
                borderRightColor: color,
                transform: [{ rotate: `${45 + leftDegrees}deg` }],
              },
            ]}
          />
        </View>
      )}

      <View style={styles.center} importantForAccessibility="no-hide-descendants">
        {complete ? (
          <Icon name="checkmark" size={size >= 40 ? 18 : 15} color={color} />
        ) : (
          <Text style={[styles.count, { fontSize: total >= 10 ? 9 : 11, color }]}>
            {have}/{total}
          </Text>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  count: { fontWeight: '600', fontVariant: ['tabular-nums'], includeFontPadding: false },
})
