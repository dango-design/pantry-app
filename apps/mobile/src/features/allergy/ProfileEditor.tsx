// Edit one person: name, color, allergens, how severe, whether "may contain" counts, other words.
// A port of the web's AllergyProfileEditor with the same wording and defaults.

import { useMemo, useState } from 'react'
import { Platform, Pressable, StyleSheet, Switch, View } from 'react-native'
import type { CustomAvoid, ProfileAllergen, Severity } from '@allergy/verdict-engine'
import { ALLERGEN_HINTS, allergenChoices } from '@pantry/core/allergy/dictionary'
import { PROFILE_COLORS, type AllergyProfileInput } from '@pantry/core/allergy/types'
import { Button, Card, Chip, Icon, ListRow, SectionHeader, Text, TextField, colors, radii, spacing, touchTarget } from '@/ui'

const SEVERITIES: { value: Severity; label: string }[] = [
  { value: 'severe', label: 'Severe' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'mild', label: 'Mild' },
]

export interface ProfileEditorProps {
  /** The person being edited, or undefined for a new person. */
  initial?: AllergyProfileInput
  /** Picks the default color for a new person. */
  existingCount?: number
  onSave: (input: AllergyProfileInput) => void
  onCancel: () => void
  onDelete?: () => void
}

export function ProfileEditor({ initial, existingCount = 0, onSave, onCancel, onDelete }: ProfileEditorProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState(initial?.color ?? PROFILE_COLORS[existingCount % PROFILE_COLORS.length]!)
  const [allergens, setAllergens] = useState<ProfileAllergen[]>(initial?.allergens ?? [])
  const [avoids, setAvoids] = useState<CustomAvoid[]>(initial?.customAvoids ?? [])
  const [newAvoid, setNewAvoid] = useState('')
  const choices = useMemo(() => allergenChoices(), [])

  const toggle = (allergenId: string) =>
    setAllergens((list) =>
      list.some((a) => a.allergenId === allergenId)
        ? list.filter((a) => a.allergenId !== allergenId)
        : [...list, { allergenId, severity: 'severe', avoidMayContain: true }],
    )
  const patch = (allergenId: string, p: Partial<ProfileAllergen>) =>
    setAllergens((list) => list.map((a) => (a.allergenId === allergenId ? { ...a, ...p } : a)))

  const addAvoid = () => {
    const term = newAvoid.trim().toLowerCase()
    if (term.length >= 2 && !avoids.some((a) => a.term === term)) setAvoids([...avoids, { term, severity: 'moderate' }])
    setNewAvoid('')
  }

  const submit = () => {
    if (!name.trim()) return
    onSave({ name: name.trim(), color, allergens, customAvoids: avoids })
  }

  return (
    <View style={styles.stack}>
      <Card style={styles.cardGap}>
        <TextField label="Name *" value={name} onChangeText={setName} placeholder="e.g. Sam" autoCapitalize="words" returnKeyType="done" />
        <View style={styles.colorBox}>
          <Text variant="bodyStrong">Color</Text>
          <View style={styles.colors}>
            {PROFILE_COLORS.map((c, i) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                accessibilityRole="button"
                accessibilityLabel={`Color ${i + 1}`}
                accessibilityState={{ selected: c === color }}
                hitSlop={4}
                style={[styles.swatch, { backgroundColor: c }, c === color && styles.swatchOn]}
              >
                {c === color ? <Icon name="checkmark" size={20} color={colors.textInverse} /> : null}
              </Pressable>
            ))}
          </View>
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader title="Allergens" />
        <View style={styles.chips}>
          {choices.map((a) => {
            const on = allergens.some((x) => x.allergenId === a.id)
            return (
              <Chip key={a.id} label={a.displayName} selected={on} icon={on ? 'checkmark' : undefined} onPress={() => toggle(a.id)} />
            )
          })}
        </View>
      </View>

      {allergens.map((a) => {
        const info = choices.find((x) => x.id === a.allergenId)
        const displayName = info?.displayName ?? a.allergenId
        const avoidMayContain = a.avoidMayContain ?? a.severity === 'severe'
        return (
          <Card key={a.allergenId} style={styles.cardGap}>
            <View>
              <Text variant="subheading">{displayName}</Text>
              {ALLERGEN_HINTS[a.allergenId] ? <Text tone="secondary">{ALLERGEN_HINTS[a.allergenId]}</Text> : null}
            </View>
            <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={`How severe is the ${displayName} allergy`}>
              {SEVERITIES.map((s) => {
                const on = a.severity === s.value
                return (
                  <Pressable
                    key={s.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    onPress={() =>
                      patch(a.allergenId, { severity: s.value, avoidMayContain: s.value === 'severe' ? true : a.avoidMayContain })
                    }
                    android_ripple={{ color: colors.ripple }}
                    style={[styles.segmentItem, on && styles.segmentOn]}
                  >
                    <Text variant="bodyStrong" style={{ color: on ? colors.text : colors.neutral[600] }}>
                      {s.label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchText}>Treat "may contain" and shared-facility warnings as not safe</Text>
              <Switch
                value={avoidMayContain}
                onValueChange={(v) => patch(a.allergenId, { avoidMayContain: v })}
                accessibilityLabel={`Treat "may contain" warnings as not safe for ${displayName}`}
                trackColor={{ true: colors.primary, false: colors.neutral[300] }}
                thumbColor={Platform.OS === 'android' ? colors.surface : undefined}
              />
            </View>
          </Card>
        )
      })}

      <View style={styles.section}>
        <SectionHeader title="Other things to avoid" />
        <Text tone="secondary">Any ingredient word, such as garlic or kiwi. Vague words like "spices" will show as "check first".</Text>
        {avoids.length > 0 ? (
          <View style={styles.chips}>
            {avoids.map((c) => (
              <Pressable
                key={c.term}
                onPress={() => setAvoids(avoids.filter((x) => x.term !== c.term))}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${c.term}`}
                android_ripple={{ color: colors.ripple }}
                hitSlop={6}
                style={styles.avoidChip}
              >
                <Text style={{ color: colors.neutral[800] }}>{c.term}</Text>
                <Icon name="close" size={16} color={colors.neutral[700]} />
              </Pressable>
            ))}
          </View>
        ) : null}
        <View style={styles.addRow}>
          <View style={styles.addField}>
            <TextField
              accessibilityLabel="Add a word to avoid"
              value={newAvoid}
              onChangeText={setNewAvoid}
              onSubmitEditing={addAvoid}
              submitBehavior="submit"
              returnKeyType="done"
              autoCapitalize="none"
              placeholder="Add a word"
            />
          </View>
          <Button title="Add" variant="secondary" onPress={addAvoid} disabled={newAvoid.trim().length < 2} />
        </View>
      </View>

      <View style={styles.actions}>
        <Button title="Cancel" variant="secondary" onPress={onCancel} style={styles.flex} fullWidth />
        <Button title="Save" onPress={submit} disabled={!name.trim()} style={styles.flex} fullWidth />
      </View>
      {onDelete ? (
        <Card padded={false}>
          <ListRow title="Delete this person" icon="trash-outline" danger onPress={onDelete} chevron={false} />
        </Card>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  stack: { gap: spacing[4] },
  cardGap: { gap: spacing[3] },
  section: { gap: spacing[2] },
  colorBox: { gap: spacing[2] },
  colors: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  swatch: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 3, borderColor: colors.neutral[900] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  segment: { flexDirection: 'row', backgroundColor: colors.neutral[100], borderRadius: radii.lg, padding: spacing[1], gap: spacing[1] },
  segmentItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, overflow: 'hidden' },
  segmentOn: { backgroundColor: colors.surface, elevation: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[3], minHeight: touchTarget },
  switchText: { flex: 1, color: colors.neutral[700] },
  avoidChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    height: 36,
    paddingHorizontal: spacing[3],
    borderRadius: radii.full,
    backgroundColor: colors.neutral[200],
    overflow: 'hidden',
  },
  addRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2] },
  addField: { flex: 1 },
  actions: { flexDirection: 'row', gap: spacing[3], paddingTop: spacing[2] },
  flex: { flex: 1 },
})
