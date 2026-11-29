// The small "Safe" or "Avoid" label on a saved product, in the web's colors.

import { StyleSheet, View } from 'react-native'
import type { SavedList } from '@pantry/core/allergy/types'
import { Icon, Text, fontWeight, radii, spacing } from '@/ui'
import { ALLERGY_COLORS } from './verdictStyle'

export function SavedBadge({ list }: { list: SavedList }) {
  const safe = list === 'safe'
  const color = safe ? ALLERGY_COLORS.safeText : ALLERGY_COLORS.avoidText
  return (
    <View style={[styles.badge, { backgroundColor: safe ? ALLERGY_COLORS.safeSoft : ALLERGY_COLORS.avoidSoft }]}>
      <Icon name={safe ? 'thumbs-up-outline' : 'thumbs-down-outline'} size={12} color={color} />
      <Text variant="caption" style={[styles.text, { color }]}>
        {safe ? 'Safe' : 'Avoid'}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    borderRadius: radii.full,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[0.5],
  },
  text: { fontWeight: fontWeight.semibold },
})
