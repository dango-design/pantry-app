// Who you are checking for. Each person is a toggle chip with their color dot. Port of the web's PersonChips.

import { StyleSheet, View } from 'react-native'
import type { AllergyProfile } from '@pantry/core/allergy/types'
import { Chip, Text, spacing } from '@/ui'

export interface PersonChipsProps {
  profiles: Pick<AllergyProfile, 'id' | 'name' | 'color'>[]
  selectedIds: string[]
  onChange: (ids: string[]) => void
  label?: string
}

export function PersonChips({ profiles, selectedIds, onChange, label = 'Checking for' }: PersonChipsProps) {
  if (profiles.length === 0) return null
  const toggle = (id: string) =>
    onChange(selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id])
  return (
    <View style={styles.box}>
      <Text variant="caption" tone="secondary" style={styles.label}>
        {label}
      </Text>
      <View style={styles.row} accessibilityLabel={label}>
        {profiles.map((p) => {
          const on = selectedIds.includes(p.id)
          return (
            <Chip
              key={p.id}
              label={p.name}
              selected={on}
              dotColor={p.color}
              icon={on ? 'checkmark' : undefined}
              onPress={() => toggle(p.id)}
            />
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing[2] },
  label: { fontWeight: '500' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
})
