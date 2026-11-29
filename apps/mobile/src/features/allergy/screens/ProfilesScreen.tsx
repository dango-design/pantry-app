// /check/profiles: the people the household checks food for. Port of the web's AllergyProfilesPage.

import { router } from 'expo-router'
import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { allergenName, unreviewedTermCount } from '@pantry/core/allergy/dictionary'
import type { AllergyProfile } from '@pantry/core/allergy/types'
import { useAllergyStore } from '@pantry/data'
import { Button, Card, EmptyState, ListRow, Screen, Text, spacing } from '@/ui'

function allergySummary(p: AllergyProfile): string {
  const parts = [
    ...p.allergens.map((a) => `${allergenName(a.allergenId)} (${a.severity})`),
    ...(p.customAvoids ?? []).map((c) => c.term),
  ]
  return parts.length > 0 ? parts.join(', ') : 'No allergies added'
}

export default function ProfilesScreen() {
  const profiles = useAllergyStore((s) => s.profiles)
  const unreviewed = useMemo(() => unreviewedTermCount(), [])
  const addPerson = () => router.push({ pathname: '/check/profile/[id]', params: { id: 'new' } })

  return (
    <Screen>
      <Text tone="secondary">
        Add each person you check food for. They don't need an account. Every product check shows a result for each of them.
      </Text>

      {profiles.length > 0 ? (
        <Card padded={false}>
          {profiles.map((p, i) => (
            <ListRow
              key={p.id}
              title={p.name}
              subtitle={allergySummary(p)}
              left={<View style={[styles.dot, { backgroundColor: p.color }]} />}
              onPress={() => router.push({ pathname: '/check/profile/[id]', params: { id: p.id } })}
              divider={i > 0}
            />
          ))}
        </Card>
      ) : (
        <EmptyState icon="people-outline" title="Nobody added yet" message="Add a person and the allergies to check for." />
      )}

      <Button title="Add a person" icon="person-add-outline" size="lg" fullWidth onPress={addPerson} />

      {profiles.length > 0 ? (
        <Button title="Chef card for restaurants" icon="restaurant-outline" variant="ghost" fullWidth onPress={() => router.push('/check/chef-card')} />
      ) : null}

      <Card style={styles.gap}>
        <Text variant="caption" tone="secondary">
          Verdicts come from a fixed allergen dictionary with a source for every word (FARE, FDA, Open Food Facts, EU 1169/2011,
          Celiac Disease Foundation). No AI decides whether food is safe.
        </Text>
        {unreviewed > 0 ? (
          <Text variant="caption" tone="secondary">
            {unreviewed} dictionary words were suggested by Claude and are waiting for a person to review them. Until then a match on
            one of them gives only "Check first", and they never hide another word.
          </Text>
        ) : null}
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  dot: { width: 12, height: 12, borderRadius: 6, marginHorizontal: spacing[1] },
  gap: { gap: spacing[1] },
})
