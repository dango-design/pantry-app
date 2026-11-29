// The body of the "Dinners on hand" panel: what the items are for (a bar split by
// role), how many dinners the mains, bases and veg would each last, and the overall
// count for the household. Ported from the web app's DinnersPanel.

import { StyleSheet, View } from 'react-native'
import { DINNER_ROLES, DINNER_ROLE_LABELS, ROLE_COLORS, ROLE_PLURALS, describeLimit, type DinnerEstimate } from '@pantry/core/pantryInsights'
import { Text, colors, radii, spacing } from '@/ui'

// Whole dinners, rounded down, since part of a dinner is not a dinner
function formatDinners(value: number): string {
  const whole = Math.floor(value + 1e-9)
  if (whole < 1) return value > 0 ? 'under 1' : 'none'
  return `${whole} ${whole === 1 ? 'dinner' : 'dinners'}`
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function recipeLine({ cookable, total }: { cookable: number; total: number }): string {
  const recipes = `your ${total} ${total === 1 ? 'recipe' : 'recipes'}`
  if (cookable === 0) return `None of ${recipes} can be made with what you have now.`
  return `You can make ${cookable} of ${recipes} now.`
}

export function DinnersPanel({ estimate, recipes }: { estimate: DinnerEstimate; recipes?: { cookable: number; total: number } }) {
  const { roleCounts, totalProducts, dinnersBy, householdSize, dinners, limitedBy } = estimate
  const maxDinners = Math.max(...DINNER_ROLES.map((role) => dinnersBy[role]))
  const people = `${householdSize} ${householdSize === 1 ? 'person' : 'people'}`
  const barLabel = `Items by role: ${roleCounts.map(({ role, count }) => `${ROLE_PLURALS[role]} ${count}`).join(', ')}`

  return (
    <View style={styles.body}>
      <View style={styles.section}>
        <Text variant="bodyStrong">
          What your {totalProducts} {totalProducts === 1 ? 'item is' : 'items are'} for
        </Text>
        {roleCounts.length > 0 ? (
          <>
            <View style={styles.roleBar} accessible accessibilityLabel={barLabel}>
              {roleCounts.map(({ role, count }) => (
                <View key={role} style={{ flex: count, backgroundColor: ROLE_COLORS[role] }} />
              ))}
            </View>
            <View style={styles.legend} importantForAccessibility="no-hide-descendants">
              {roleCounts.map(({ role, count }) => (
                <View key={role} style={styles.legendItem}>
                  <View style={[styles.legendSwatch, { backgroundColor: ROLE_COLORS[role] }]} />
                  <Text variant="caption" tone="secondary">
                    {ROLE_PLURALS[role]} <Text variant="caption">{count}</Text>
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </View>

      <View style={styles.meters}>
        {DINNER_ROLES.map((role) => {
          const fill = maxDinners > 0 ? dinnersBy[role] / maxDinners : 0
          return (
            <View key={role} style={styles.meter} accessible accessibilityLabel={`${DINNER_ROLE_LABELS[role]}: ${formatDinners(dinnersBy[role])}`}>
              <Text variant={role === limitedBy ? 'bodyStrong' : 'body'} style={styles.meterLabel}>
                {DINNER_ROLE_LABELS[role]}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${fill * 100}%`, backgroundColor: ROLE_COLORS[role] }]} />
              </View>
              <Text variant="caption" tone="secondary" style={styles.meterValue}>
                {formatDinners(dinnersBy[role])}
              </Text>
            </View>
          )
        })}
      </View>

      <View style={styles.estimate}>
        <Text>
          <Text variant="bodyStrong">
            {dinners > 0 ? `About ${dinners} ${dinners === 1 ? 'dinner' : 'dinners'}` : 'Not enough for a full dinner'}
          </Text>{' '}
          for {people}. {capitalize(describeLimit(limitedBy))}.
        </Text>
        <Text variant="caption" tone="secondary">
          An estimate from amounts, at about 6 oz of a main per person. Expired food and snacking fruit are left out.
        </Text>
      </View>

      {recipes && recipes.total > 0 ? (
        <Text variant="caption" tone="secondary">
          {recipeLine(recipes)}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  body: { padding: spacing[4], gap: spacing[3] },
  section: { gap: spacing[1.5] },
  roleBar: { flexDirection: 'row', height: 14, gap: 2, borderRadius: radii.DEFAULT, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing[3], rowGap: spacing[1] },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  legendSwatch: { width: 8, height: 8, borderRadius: 2 },
  meters: { gap: spacing[2] },
  meter: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  meterLabel: { width: 56 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.neutral[100] },
  fill: { height: '100%', borderRadius: 4 },
  meterValue: { minWidth: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
  estimate: { backgroundColor: colors.neutral[100], borderRadius: radii.lg, padding: spacing[3], gap: spacing[1] },
})
