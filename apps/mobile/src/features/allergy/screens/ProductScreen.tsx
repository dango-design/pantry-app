// /check/product/[gtin]: the verdict for one product for each selected person, with the reasons, the
// ingredients, the source and the web's warnings. Save as safe or avoid, check again, or add to the pantry.
//
// The Check screen looks the barcode up before opening this screen and passes checked=1. Opened any
// other way (a link, or after the app restarted), this screen looks the barcode up itself.

import { router, useLocalSearchParams } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native'
import { parseBarcode } from '@pantry/core/allergy/barcode'
import { productName } from '@pantry/core/allergy/products'
import type { SavedList } from '@pantry/core/allergy/types'
import { verdictFor } from '@pantry/core/allergy/verdict'
import { useAllergyStore, useRecordsForGtin, useSelectedProfiles } from '@pantry/data'
import { Button, Icon, Notice, Screen, Text, colors, fontWeight, radii, spacing, touchTarget, type IconName } from '@/ui'
import { AllergyResult } from '../AllergyResult'
import { checkBarcode, getLookupInfo, type LookupInfo } from '../check'
import { PersonChips } from '../PersonChips'
import { ALLERGY_COLORS } from '../verdictStyle'

function parseParam(raw: string | undefined): { gtin: string; storeMade: boolean } | null {
  if (!raw) return null
  try {
    return parseBarcode(raw)
  } catch {
    return null
  }
}

export default function ProductScreen() {
  const params = useLocalSearchParams<{ gtin?: string; checked?: string }>()
  const parsed = useMemo(() => parseParam(params.gtin), [params.gtin])
  const gtin = parsed?.gtin ?? null

  const { profiles, selected, selectedIds } = useSelectedProfiles()
  const setSelectedProfileIds = useAllergyStore((s) => s.setSelectedProfileIds)
  const saved = useAllergyStore((s) => s.saved)
  const saveProduct = useAllergyStore((s) => s.saveProduct)
  const removeSaved = useAllergyStore((s) => s.removeSaved)

  const [info, setInfo] = useState<LookupInfo | undefined>(() =>
    gtin && params.checked === '1' ? getLookupInfo(gtin) : undefined,
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(
    async (force: boolean) => {
      if (!gtin) return
      setLoading(true)
      setError(null)
      try {
        const r = await checkBarcode(gtin, { force })
        setInfo({ storeMade: r.storeMade, sourceErrors: r.sourceErrors, fromCacheOnly: r.fromCacheOnly })
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setLoading(false)
      }
    },
    [gtin],
  )

  // Look the barcode up once when the Check screen did not already do it
  const requested = useRef<string | null>(null)
  useEffect(() => {
    if (!gtin || info || requested.current === gtin) return
    requested.current = gtin
    void run(false)
  }, [gtin, info, run])

  const records = useRecordsForGtin(gtin)
  const result = useMemo(() => (gtin ? verdictFor(gtin, records, selected) : null), [gtin, records, selected])
  const { name, brand } = productName(records)
  const savedEntry = saved.find((s) => s.gtin === gtin)

  if (!parsed || !gtin) {
    return (
      <Screen>
        <Notice tone="error" message="That is not a product barcode. Check the digits and try again." />
        <Button title="Back to Check" onPress={() => router.replace('/check')} />
      </Screen>
    )
  }

  // Until the first lookup answers, the cache may be empty, which would wrongly read as "no ingredient list"
  if (!info) {
    return (
      <Screen>
        {error ? (
          <>
            <Notice tone="error" message={error} />
            <Button title="Try again" onPress={() => void run(false)} loading={loading} />
          </>
        ) : (
          <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Checking">
            <ActivityIndicator size="large" color={colors.primary} />
            <Text tone="secondary">Checking…</Text>
          </View>
        )}
      </Screen>
    )
  }

  const storeMade = info.storeMade || parsed.storeMade
  const notFound = !storeMade && records.length === 0
  const title = records.length > 0 ? name : storeMade ? 'Store-made item' : `Barcode ${gtin}`

  const toggleSaved = (list: SavedList) => {
    if (savedEntry?.list === list) removeSaved(gtin)
    else saveProduct({ gtin, list, name: records.length > 0 ? name : null, brand })
  }

  return (
    <Screen>
      {profiles.length > 0 ? (
        <PersonChips
          profiles={profiles}
          selectedIds={selectedIds}
          onChange={(ids) => setSelectedProfileIds(ids.length === profiles.length ? null : ids)}
        />
      ) : null}

      {notFound ? (
        <Text style={{ color: colors.neutral[700] }}>
          {info.sourceErrors.length > 0
            ? `Could not reach Open Food Facts: ${info.sourceErrors[0]}`
            : 'Open Food Facts does not know this barcode.'}
        </Text>
      ) : info.fromCacheOnly && info.sourceErrors.length > 0 ? (
        <Text variant="caption" tone="secondary">
          Could not reach Open Food Facts ({info.sourceErrors[0]}). This shows the copy saved on this phone.
        </Text>
      ) : null}

      {error ? <Notice tone="error" message={error} /> : null}

      {result ? (
        <AllergyResult
          result={result}
          title={title}
          brand={brand}
          profiles={selected}
          fetchedAt={records.map((r) => r.fetchedAt).sort().pop()}
          emptyPeopleMessage={
            profiles.length === 0 ? (
              <View style={styles.gap}>
                <Text style={{ color: colors.neutral[700] }}>Nobody to check for yet.</Text>
                <Button title="Add people and their allergies" variant="secondary" onPress={() => router.push('/check/profiles')} />
              </View>
            ) : (
              'Choose who you are checking for above.'
            )
          }
        />
      ) : null}

      <View style={styles.actions}>
        <SaveButton
          label={savedEntry?.list === 'safe' ? 'Saved as safe' : 'Save as safe'}
          icon={savedEntry?.list === 'safe' ? 'thumbs-up' : 'thumbs-up-outline'}
          on={savedEntry?.list === 'safe'}
          onBackground={ALLERGY_COLORS.safeOn}
          onText={ALLERGY_COLORS.safeOnText}
          onPress={() => toggleSaved('safe')}
        />
        <SaveButton
          label={savedEntry?.list === 'avoid' ? 'Saved as avoid' : 'Save as avoid'}
          icon={savedEntry?.list === 'avoid' ? 'thumbs-down' : 'thumbs-down-outline'}
          on={savedEntry?.list === 'avoid'}
          onBackground={ALLERGY_COLORS.avoidOn}
          onText={ALLERGY_COLORS.avoidOnText}
          onPress={() => toggleSaved('avoid')}
        />
      </View>
      {savedEntry ? (
        <Text variant="caption" tone="secondary" align="center">
          Tap the saved button again to remove it from your list.
        </Text>
      ) : null}
      <Button
        title="Add to pantry"
        icon="add"
        fullWidth
        onPress={() => router.push({ pathname: '/pantry/add', params: { gtin } })}
      />
      <Button
        title="Check again"
        icon="refresh-outline"
        variant="secondary"
        fullWidth
        loading={loading}
        onPress={() => void run(true)}
        accessibilityLabel="Check again with Open Food Facts"
      />
    </Screen>
  )
}

function SaveButton({
  label,
  icon,
  on,
  onBackground,
  onText,
  onPress,
}: {
  label: string
  icon: IconName
  on: boolean
  onBackground: string
  onText: string
  onPress: () => void
}) {
  const text = on ? onText : colors.primary
  return (
    <View style={[styles.saveWrap, { backgroundColor: on ? onBackground : colors.primarySoft, borderColor: on ? onBackground : colors.primaryMuted }]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        android_ripple={{ color: colors.ripple }}
        style={({ pressed }) => [styles.save, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <Icon name={icon} size={18} color={text} />
        <Text style={[styles.saveText, { color: text }]} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  gap: { gap: spacing[3] },
  loading: { alignItems: 'center', gap: spacing[3], paddingVertical: spacing[10] },
  actions: { flexDirection: 'row', gap: spacing[2] },
  saveWrap: { flex: 1, borderRadius: radii.lg, borderWidth: 1, overflow: 'hidden' },
  save: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1.5],
    paddingHorizontal: spacing[2],
  },
  saveText: { fontWeight: fontWeight.medium, flexShrink: 1 },
  pressed: { opacity: 0.8 },
})
