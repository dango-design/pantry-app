// The full verdict for one product: overall result, one row per person with their reasons, the
// ingredients with trigger words marked, the source and date, notes, and the "check the label" notice.
// A port of the web's AllergyResult with the same wording. It only shows what the engine returned.

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import type { EvaluationResult, ProfileVerdict } from '@allergy/verdict-engine'
import { condenseReasons, highlightWords, LABEL_NOTICE } from '@pantry/core/allergy/display'
import { SOURCE_LABEL } from '@pantry/core/allergy/products'
import type { AllergyProfile } from '@pantry/core/allergy/types'
import { Card, Icon, SectionHeader, Text, colors, fontSize, fontWeight, radii, spacing } from '@/ui'
import { VerdictBadge } from './VerdictBadge'
import { ALLERGY_COLORS, LINE_COLOR, VERDICT_ICON } from './verdictStyle'

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The ingredient list with the given words marked. */
export function IngredientText({ text, words }: { text: string; words: string[] }) {
  const terms = words.filter((w) => w.length > 1).sort((a, b) => b.length - a.length)
  if (terms.length === 0) return <Text style={styles.ingredients}>{text}</Text>
  const re = new RegExp(`(${terms.map(escapeRegex).join('|')})`, 'gi')
  const parts = text.split(re)
  return (
    <Text style={styles.ingredients}>
      {parts.map((part, i) =>
        terms.some((w) => w.toLowerCase() === part.toLowerCase()) ? (
          <Text key={i} style={styles.mark}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  )
}

function PersonRow({ row, color, first }: { row: ProfileVerdict; color?: string; first: boolean }) {
  const lines = condenseReasons(row.reasons)
  return (
    <View style={[styles.person, !first && styles.personDivider]}>
      <View style={styles.personHead}>
        <View style={styles.personName}>
          <View style={[styles.dot, { backgroundColor: color ?? ALLERGY_COLORS.noColor }]} />
          <Text variant="subheading" numberOfLines={1} style={styles.shrink}>
            {row.profileName}
          </Text>
        </View>
        <VerdictBadge verdict={row.verdict} size="sm" />
      </View>
      {row.verdict === 'green' ? (
        <Text tone="secondary">{row.summary}</Text>
      ) : (
        <View style={styles.lines}>
          {lines.map((l, i) => (
            <View key={i} style={styles.line}>
              <MaterialCommunityIcons name={VERDICT_ICON[l.verdict]} size={14} color={LINE_COLOR[l.verdict]} style={styles.lineIcon} />
              <Text style={[styles.shrink, { color: LINE_COLOR[l.verdict] }]}>{l.message}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  )
}

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString()
}

export interface AllergyResultProps {
  result: EvaluationResult
  title: string
  brand?: string | null
  /** The people in the result. Used for their colors and to pick which words to highlight. */
  profiles: AllergyProfile[]
  /** When this app last fetched the record, shown when the source gives no date of its own. */
  fetchedAt?: string | null
  /** Shown when nobody is selected. */
  emptyPeopleMessage?: ReactNode
}

export function AllergyResult({ result, title, brand, profiles, fetchedAt, emptyPeopleMessage }: AllergyResultProps) {
  const words = highlightWords(result, profiles)
  const notes = result.warnings.filter((w) => !w.affectsVerdict)
  const updated = formatDate(result.display.sourceUpdatedAt)
  const fetched = formatDate(fetchedAt)
  const colorOf = (id: string) => profiles.find((p) => p.id === id)?.color

  return (
    <View style={styles.stack}>
      <Card style={styles.headCard}>
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {brand ? <Text tone="secondary">{brand}</Text> : null}
        {result.profiles.length > 0 ? (
          <VerdictBadge verdict={result.overall} size="lg" label={result.storeMade ? 'Store-made: ask staff' : undefined} />
        ) : null}
        {result.confidence.label ? (
          <Text variant="bodyStrong" style={{ color: colors.neutral[700] }}>
            {result.confidence.label}
          </Text>
        ) : null}
      </Card>

      {result.profiles.length === 0 ? (
        <Card>
          {typeof emptyPeopleMessage === 'string' || emptyPeopleMessage === undefined ? (
            <Text style={{ color: colors.neutral[700] }}>{emptyPeopleMessage ?? 'Choose who you are checking for.'}</Text>
          ) : (
            emptyPeopleMessage
          )}
        </Card>
      ) : (
        <Card>
          {result.profiles.map((row, i) => (
            <PersonRow key={row.profileId} row={row} color={colorOf(row.profileId)} first={i === 0} />
          ))}
        </Card>
      )}

      <View>
        <SectionHeader title="Ingredients" />
        {result.display.ingredientsText ? (
          <Card style={styles.headCard}>
            <IngredientText text={result.display.ingredientsText} words={words} />
            {result.display.containsStatement ? <Text style={styles.statement}>{result.display.containsStatement}</Text> : null}
            {result.display.mayContainStatement ? <Text style={styles.statement}>{result.display.mayContainStatement}</Text> : null}
            {notes.map((n) => (
              <Text key={n.message} variant="caption" tone="secondary">
                Note: {n.message}. Every word was still checked.
              </Text>
            ))}
            <Text variant="caption" tone="secondary">
              Source: {result.display.source ? SOURCE_LABEL[result.display.source] : 'unknown'}
              {updated ? ` · updated ${updated}` : fetched ? ` · fetched ${fetched}` : ''}
            </Text>
          </Card>
        ) : (
          <View style={[styles.box, styles.missingBox]}>
            <Icon name="warning-outline" size={18} color={ALLERGY_COLORS.missingText} />
            <Text style={[styles.shrink, { color: ALLERGY_COLORS.missingText }]}>
              {result.storeMade
                ? 'This barcode was printed in the store, so it does not identify a product. Ask staff for the ingredients.'
                : "We don't have the ingredient list for this product, so it can't be checked. Read the label on the package."}
            </Text>
          </View>
        )}
      </View>

      <View style={[styles.box, styles.labelBox]}>
        <Icon name="information-circle-outline" size={18} color={ALLERGY_COLORS.labelText} />
        <Text style={[styles.shrink, { color: ALLERGY_COLORS.labelText }]}>{LABEL_NOTICE}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  stack: { gap: spacing[3] },
  headCard: { gap: spacing[2] },
  person: { paddingVertical: spacing[3], gap: spacing[1] },
  personDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.divider },
  personHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[2] },
  personName: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexShrink: 1 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  lines: { gap: spacing[0.5] },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[1.5] },
  lineIcon: { marginTop: 3 },
  shrink: { flexShrink: 1 },
  ingredients: { ...fontSize.sm, lineHeight: 24, color: colors.neutral[800] },
  mark: { backgroundColor: ALLERGY_COLORS.highlight, fontWeight: fontWeight.semibold, color: colors.neutral[900] },
  statement: { fontWeight: fontWeight.semibold, color: colors.neutral[900] },
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2], padding: spacing[3], borderRadius: radii.xl, borderWidth: 1 },
  missingBox: { backgroundColor: ALLERGY_COLORS.missingBackground, borderColor: ALLERGY_COLORS.missingBorder },
  labelBox: { backgroundColor: ALLERGY_COLORS.labelBackground, borderColor: ALLERGY_COLORS.labelBorder },
})
