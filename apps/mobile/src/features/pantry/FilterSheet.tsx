// Filters and sort for the Pantry list: where it is kept, when it expires, and the
// sort order. Food type is filtered with the chips on the screen itself.

import { StyleSheet, View } from 'react-native'
import { STORAGE_LOCATIONS } from '@pantry/core/constants'
import type { StorageLocation } from '@pantry/core'
import { BottomSheet, Button, Chip, SectionHeader, spacing } from '@/ui'

export type ExpirationFilter = 'all' | 'expired' | 'today' | 'week' | 'month'
export type SortOption = 'expiration' | 'category' | 'location' | 'name'

const EXPIRATION_OPTIONS: { key: ExpirationFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'expired', label: 'Expired' },
  { key: 'today', label: 'Expiring today' },
  { key: 'week', label: 'Within 7 days' },
  { key: 'month', label: 'Within 30 days' },
]

const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: 'expiration', label: 'Expiration date' },
  { key: 'category', label: 'Type of food' },
  { key: 'location', label: 'Location' },
  { key: 'name', label: 'Name' },
]

interface FilterSheetProps {
  visible: boolean
  onClose: () => void
  locations: Set<StorageLocation>
  onLocationsChange: (locations: Set<StorageLocation>) => void
  expiration: ExpirationFilter
  onExpirationChange: (filter: ExpirationFilter) => void
  sortBy: SortOption
  onSortChange: (sort: SortOption) => void
  onReset: () => void
}

export function FilterSheet({
  visible,
  onClose,
  locations,
  onLocationsChange,
  expiration,
  onExpirationChange,
  sortBy,
  onSortChange,
  onReset,
}: FilterSheetProps) {
  const toggleLocation = (key: StorageLocation) => {
    const next = new Set(locations)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    onLocationsChange(next)
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Filter and sort"
      footer={
        <View style={styles.footer}>
          <Button title="Reset" variant="secondary" onPress={onReset} style={styles.flex} fullWidth />
          <Button title="Done" onPress={onClose} style={styles.flex} fullWidth />
        </View>
      }
    >
      <SectionHeader title="Location" />
      <View style={styles.chips}>
        <Chip label="All" selected={locations.size === 0} onPress={() => onLocationsChange(new Set())} />
        {Object.entries(STORAGE_LOCATIONS).map(([key, config]) => (
          <Chip key={key} label={config.label} dotColor={config.color} selected={locations.has(key)} onPress={() => toggleLocation(key)} />
        ))}
      </View>

      <SectionHeader title="Expires" />
      <View style={styles.chips}>
        {EXPIRATION_OPTIONS.map((option) => (
          <Chip key={option.key} label={option.label} selected={expiration === option.key} onPress={() => onExpirationChange(option.key)} />
        ))}
      </View>

      <SectionHeader title="Sort by" />
      <View style={styles.chips}>
        {SORT_OPTIONS.map((option) => (
          <Chip key={option.key} label={option.label} selected={sortBy === option.key} onPress={() => onSortChange(option.key)} />
        ))}
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  footer: { flexDirection: 'row', gap: spacing[2] },
  flex: { flex: 1 },
})
