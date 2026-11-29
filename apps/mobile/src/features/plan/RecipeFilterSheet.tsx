// Cuisine, difficulty, dietary and cook time filters for the recipe list. Like the web app's RecipeFilterSheet.
// Changes apply as you tap; "Apply filters" just closes the sheet.

import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import type { DietaryRestriction } from '@pantry/core'
import { BottomSheet, Button, Chip, Text, spacing } from '@/ui'
import {
  CUISINE_OPTIONS,
  DIFFICULTY_OPTIONS,
  FILTER_DIETARY_OPTIONS,
  MAX_COOK_TIME_OPTIONS,
  NO_FILTERS,
  countActiveFilters,
  type SheetFilters,
} from './recipeFilters'

export interface RecipeFilterSheetProps {
  visible: boolean
  filters: SheetFilters
  onChange: (filters: SheetFilters) => void
  onClose: () => void
}

export function RecipeFilterSheet({ visible, filters, onChange, onClose }: RecipeFilterSheetProps) {
  const active = countActiveFilters(filters)

  const toggleDietary = (key: DietaryRestriction) => {
    const dietary = filters.dietary.includes(key) ? filters.dietary.filter((d) => d !== key) : [...filters.dietary, key]
    onChange({ ...filters, dietary })
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Recipe filters"
      footer={<Button title={`Apply filters${active > 0 ? ` (${active})` : ''}`} onPress={onClose} fullWidth />}
    >
      {active > 0 && (
        <Button title="Reset" variant="ghost" size="sm" icon="refresh-outline" onPress={() => onChange(NO_FILTERS)} />
      )}

      <Group title="Cuisine">
        {CUISINE_OPTIONS.map((c) => (
          <Chip key={c} label={c} selected={filters.cuisine === c} onPress={() => onChange({ ...filters, cuisine: c })} />
        ))}
      </Group>

      <Group title="Difficulty">
        {DIFFICULTY_OPTIONS.map((o) => (
          <Chip
            key={o.key}
            label={o.label}
            selected={filters.difficulty === o.key}
            onPress={() => onChange({ ...filters, difficulty: o.key })}
          />
        ))}
      </Group>

      <Group title="Dietary">
        {FILTER_DIETARY_OPTIONS.map((o) => (
          <Chip key={o.key} label={o.label} selected={filters.dietary.includes(o.key)} onPress={() => toggleDietary(o.key)} />
        ))}
      </Group>

      <Group title="Max cook time">
        {MAX_COOK_TIME_OPTIONS.map((o) => (
          <Chip
            key={o.key}
            label={o.label}
            selected={filters.maxMinutes === o.key}
            onPress={() => onChange({ ...filters, maxMinutes: o.key })}
          />
        ))}
      </Group>
    </BottomSheet>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <Text variant="bodyStrong">{title}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing[2], marginBottom: spacing[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
})
