// /check/chef-card: a card to show restaurant staff, in English. The text is fixed wording built from
// the profiles (buildChefCard), so it works offline. Port of the web's ChefCardPage; Share replaces
// Print and Copy (Android's share sheet has Copy).

import { router } from 'expo-router'
import { useMemo } from 'react'
import { Share, StyleSheet, View } from 'react-native'
import { buildChefCard, chefCardToText } from '@allergy/food-data'
import { getDictionary } from '@pantry/core/allergy/dictionary'
import { useAllergyStore, useSelectedProfiles } from '@pantry/data'
import { Button, Card, Screen, Text, colors, fontSize, fontWeight, radii, spacing } from '@/ui'
import { PersonChips } from '../PersonChips'

export default function ChefCardScreen() {
  const { profiles, selected, selectedIds } = useSelectedProfiles()
  const setSelectedProfileIds = useAllergyStore((s) => s.setSelectedProfileIds)

  const card = useMemo(() => {
    // People with nothing to avoid would give an empty sentence, so they are left off the card.
    const withAllergies = selected.filter((p) => p.allergens.length > 0 || (p.customAvoids?.length ?? 0) > 0)
    return withAllergies.length > 0 ? buildChefCard(withAllergies, getDictionary().allergens) : null
  }, [selected])

  const share = async () => {
    if (!card) return
    try {
      await Share.share({ title: card.title, message: chefCardToText(card) })
    } catch {
      // The share sheet could not open. Nothing to undo.
    }
  }

  return (
    <Screen>
      {profiles.length === 0 ? (
        <Card style={styles.gap}>
          <Text style={{ color: colors.neutral[700] }}>Add people and their allergies first.</Text>
          <Button title="Add people" icon="person-add-outline" onPress={() => router.push('/check/profiles')} />
        </Card>
      ) : (
        <PersonChips
          label="Card for"
          profiles={profiles}
          selectedIds={selectedIds}
          onChange={(ids) => setSelectedProfileIds(ids.length === profiles.length ? null : ids)}
        />
      )}

      {card ? (
        <>
          <View style={styles.card}>
            <Text style={styles.title} accessibilityRole="header">
              {card.title}
            </Text>
            {card.lines.map((line, i) => (
              <Text key={i} style={styles.line}>
                {line}
              </Text>
            ))}
          </View>
          <Button title="Share" icon="share-social-outline" fullWidth onPress={() => void share()} />
          <Text variant="caption" tone="secondary">
            Translated cards come later, with the family server.
          </Text>
        </>
      ) : profiles.length > 0 ? (
        <Text tone="secondary">
          {selected.length === 0 ? 'Choose who the card is for.' : 'The people chosen have no allergies listed yet.'}
        </Text>
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  gap: { gap: spacing[3] },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.neutral[900],
    borderRadius: radii['2xl'],
    padding: spacing[6],
    gap: spacing[3],
  },
  title: { ...fontSize['2xl'], fontWeight: fontWeight.bold, color: colors.neutral[900], marginBottom: spacing[1] },
  line: { ...fontSize.lg, color: colors.neutral[900] },
})
