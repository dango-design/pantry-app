// /check: who the check is for, a live barcode scanner, a field to type the barcode, and the saved and
// recent products. A code is looked up here (like the web's CheckPage), then the product screen opens.

import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native'
import { parseBarcode } from '@pantry/core/allergy/barcode'
import { useAllergyStore, useSelectedProfiles } from '@pantry/data'
import { Button, Card, IconButton, ListRow, Screen, SectionHeader, Text, TextField, colors, radii, spacing } from '@/ui'
import { checkBarcode } from '../check'
import { PersonChips } from '../PersonChips'
import { SavedBadge } from '../SavedBadge'

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const
/** The same code is ignored until it has been out of view this long, so one barcode does not open twice. */
const SAME_CODE_MS = 3000
const RECENT_COUNT = 8

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const

export default function CheckScreen() {
  const { profiles, selectedIds } = useSelectedProfiles()
  const setSelectedProfileIds = useAllergyStore((s) => s.setSelectedProfileIds)
  const saved = useAllergyStore((s) => s.saved)
  const scans = useAllergyStore((s) => s.scans)

  const [permission, requestPermission] = useCameraPermissions()
  const [focused, setFocused] = useState(true)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [torch, setTorch] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Refs, because camera events can arrive faster than React re-renders
  const busyRef = useRef(false)
  const lastScan = useRef<{ code: string; at: number } | null>(null)

  // The camera runs only while this screen is in front. Coming back from a product starts it again.
  useFocusEffect(
    useCallback(() => {
      setFocused(true)
      // The barcode just checked is often still in front of the camera when the person comes back.
      // Start its wait again so it does not open a second time straight away.
      if (lastScan.current) lastScan.current = { ...lastScan.current, at: Date.now() }
      return () => {
        setFocused(false)
        setTorch(false)
      }
    }, []),
  )

  const open = useCallback(async (raw: string, symbology?: string) => {
    if (busyRef.current || !raw.trim()) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      const r = await checkBarcode(raw, { symbology })
      router.push({ pathname: '/check/product/[gtin]', params: { gtin: r.gtin, checked: '1' } })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }, [])

  const onScanned = useCallback(
    ({ data, type }: BarcodeScanningResult) => {
      if (busyRef.current) return
      const now = Date.now()
      const last = lastScan.current
      lastScan.current = { code: data, at: now }
      // While the same barcode stays in view, the wait keeps restarting, so it opens only once
      if (last && last.code === data && now - last.at < SAME_CODE_MS) return
      // A misread usually fails the check digit. Skip it quietly and wait for a clean read.
      try {
        parseBarcode(data, type)
      } catch {
        return
      }
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
      setCode(data)
      void open(data, type)
    },
    [open],
  )

  const recent = scans.slice(0, RECENT_COUNT)
  const showCamera = permission?.granted && focused && !cameraError

  return (
    <Screen>
      {profiles.length === 0 ? (
        <Card style={styles.gap}>
          <Text style={{ color: colors.neutral[700] }}>Add the people you check food for, and their allergies.</Text>
          <Button title="Add people" icon="person-add-outline" onPress={() => router.push('/check/profiles')} />
        </Card>
      ) : (
        <PersonChips
          profiles={profiles}
          selectedIds={selectedIds}
          onChange={(ids) => setSelectedProfileIds(ids.length === profiles.length ? null : ids)}
        />
      )}

      <View style={styles.cameraBox}>
        {showCamera ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
            onBarcodeScanned={busy ? undefined : onScanned}
            onMountError={(e) => setCameraError(e.message)}
          />
        ) : null}
        {showCamera ? <View pointerEvents="none" style={styles.guide} /> : null}

        {showCamera ? (
          <View style={styles.torch}>
            <IconButton
              icon={torch ? 'flashlight' : 'flashlight-outline'}
              color={colors.textInverse}
              onPress={() => setTorch((t) => !t)}
              accessibilityLabel={torch ? 'Turn the light off' : 'Turn the light on'}
            />
          </View>
        ) : null}

        {showCamera && !busy ? (
          <Text variant="caption" style={styles.cameraHint}>
            Point the camera at the barcode
          </Text>
        ) : null}

        {busy ? (
          <View style={styles.busy} accessibilityRole="progressbar" accessibilityLabel="Checking">
            <ActivityIndicator size="large" color={colors.textInverse} />
            <Text style={styles.cameraText}>Checking…</Text>
          </View>
        ) : null}

        {!permission ? null : cameraError ? (
          <View style={styles.cameraMessage}>
            <Text style={styles.cameraText}>The camera could not start: {cameraError}</Text>
            <Button title="Try again" size="sm" variant="secondary" onPress={() => setCameraError(null)} />
          </View>
        ) : !permission.granted ? (
          <View style={styles.cameraMessage}>
            <Text style={styles.cameraText}>
              {permission.canAskAgain
                ? 'Pantry needs the camera to read barcodes. You can also type the number below.'
                : 'Camera access is off for Pantry. Turn it on in the phone settings, or type the number below.'}
            </Text>
            {permission.canAskAgain ? (
              <Button title="Allow camera" size="sm" variant="secondary" icon="camera-outline" onPress={() => void requestPermission()} />
            ) : (
              <View style={styles.row}>
                <Button title="Open settings" size="sm" variant="secondary" onPress={() => void Linking.openSettings()} />
                <Button title="Try again" size="sm" variant="secondary" onPress={() => void requestPermission()} />
              </View>
            )}
          </View>
        ) : null}
      </View>

      <Card style={styles.gap}>
        <View style={styles.entry}>
          <View style={styles.flex}>
            <TextField
              accessibilityLabel="Barcode number"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              returnKeyType="search"
              autoComplete="off"
              placeholder="Barcode number"
              onSubmitEditing={() => void open(code)}
              style={styles.codeInput}
            />
          </View>
          <Button title="Check" onPress={() => void open(code)} loading={busy} disabled={!code.trim()} />
        </View>
        {error ? (
          <Text tone="danger" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </Card>

      {saved.length > 0 ? (
        <View>
          <SectionHeader title="Saved" />
          <Card padded={false}>
            {saved.map((s, i) => (
              <ListRow
                key={s.gtin}
                title={s.name ?? `Barcode ${s.gtin}`}
                subtitle={s.brand ?? undefined}
                right={<SavedBadge list={s.list} />}
                onPress={() => void open(s.gtin)}
                disabled={busy}
                divider={i > 0}
              />
            ))}
          </Card>
        </View>
      ) : null}

      {recent.length > 0 ? (
        <View>
          <SectionHeader title="Recent checks" />
          <Card padded={false}>
            {recent.map((s, i) => (
              <ListRow
                key={s.gtin}
                title={s.name ?? `Barcode ${s.gtin}`}
                subtitle={s.brand ?? undefined}
                value="Check again"
                onPress={() => void open(s.gtin)}
                disabled={busy}
                divider={i > 0}
              />
            ))}
          </Card>
        </View>
      ) : null}

      <Card padded={false}>
        <ListRow
          title="People and allergies"
          subtitle={profiles.length > 0 ? profiles.map((p) => p.name).join(', ') : 'Nobody added yet'}
          icon="people-outline"
          onPress={() => router.push('/check/profiles')}
        />
        <ListRow
          title="Chef card"
          subtitle="A card to show restaurant staff"
          icon="restaurant-outline"
          onPress={() => router.push('/check/chef-card')}
          divider
        />
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  gap: { gap: spacing[3] },
  row: { flexDirection: 'row', gap: spacing[2], flexWrap: 'wrap', justifyContent: 'center' },
  flex: { flex: 1 },
  cameraBox: {
    height: 260,
    borderRadius: radii['2xl'],
    overflow: 'hidden',
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guide: { width: '78%', height: 110, borderRadius: radii.xl, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)' },
  torch: { position: 'absolute', top: spacing[2], right: spacing[2], backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 24 },
  cameraHint: { position: 'absolute', bottom: spacing[3], color: colors.textInverse },
  busy: { ...fill, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', gap: spacing[2] },
  cameraMessage: { ...fill, alignItems: 'center', justifyContent: 'center', gap: spacing[3], padding: spacing[4] },
  cameraText: { color: colors.textInverse, textAlign: 'center' },
  entry: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[2] },
  codeInput: { letterSpacing: 1.5 },
})
