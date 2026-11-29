// Scan a product barcode to add it, like the web app's BarcodeScanner. Reads EAN-13,
// EAN-8, UPC-A and UPC-E with expo-camera, buzzes on a read, and looks the product up
// on Open Food Facts (the same lookup and cache the Check tab uses), then in the
// pantry's own lookup when signed in. The result goes back to the Add screen.

import { useRef, useState } from 'react'
import { Linking, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { useDataMode } from '@pantry/data'
import { lookupProduct, NotABarcodeError } from '@pantry/data/allergyLookup'
import { Button, EmptyState, LoadingView, Notice, Screen, Text, TextField, colors, radii, spacing } from '@/ui'
import { leaveScan, type ScanResult } from './handoff'
import { scanFromEdgeFunction, scanFromRecords, symbologyHint } from './smartAdd'

// The same code read again within this time is ignored
const REPEAT_MS = 3000

/** Hand the result to the Add screen under this one */
function finish(scan: ScanResult) {
  leaveScan(scan)
  if (router.canGoBack()) router.back()
  else router.replace('/pantry/add')
}

export function BarcodeScanner() {
  const [permission, requestPermission] = useCameraPermissions()
  const cloud = useDataMode() === 'cloud'
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ text: string; gtin?: string } | null>(null)
  const [manual, setManual] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const busyRef = useRef(false)
  const lastRead = useRef<{ code: string; at: number } | null>(null)

  const lookup = async (raw: string, type?: string) => {
    busyRef.current = true
    setBusy(true)
    setProblem(null)
    try {
      let result
      try {
        result = await lookupProduct(raw, { symbology: type ? symbologyHint(type) : undefined })
      } catch (error) {
        setProblem({ text: error instanceof NotABarcodeError ? error.message : 'Could not look up the barcode. Check your connection and try again.' })
        return
      }
      if (result.storeMade) {
        setProblem({ text: 'This barcode was printed in the store, so it does not name a product. Type the item name instead.', gtin: result.gtin })
        return
      }
      let scan = scanFromRecords(result.gtin, result.records)
      if (!scan.name && cloud) scan = await scanFromEdgeFunction(result.gtin)
      if (!scan.name) {
        setProblem({
          text: result.sourceErrors[0] ?? 'Open Food Facts does not know this product. Type the item name instead.',
          gtin: result.gtin,
        })
        return
      }
      finish(scan)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const handleScanned = ({ data, type }: BarcodeScanningResult) => {
    if (busyRef.current || problem) return
    const now = Date.now()
    if (lastRead.current && lastRead.current.code === data && now - lastRead.current.at < REPEAT_MS) return
    lastRead.current = { code: data, at: now }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    void lookup(data, type)
  }

  const problemPanel = problem ? (
    <View style={styles.problem}>
      <Notice tone="warning" message={problem.text} />
      <View style={styles.row}>
        <Button
          title="Scan again"
          variant="secondary"
          style={styles.flex}
          fullWidth
          onPress={() => {
            lastRead.current = null
            setProblem(null)
          }}
        />
        <Button title="Type it" style={styles.flex} fullWidth onPress={() => (problem.gtin ? finish({ gtin: problem.gtin }) : router.back())} />
      </View>
    </View>
  ) : null

  // Typing the digits, for a barcode the camera cannot read
  if (manual) {
    return (
      <Screen
        refreshable={false}
        syncBanner={false}
        footer={
          <Button title="Look up" size="lg" fullWidth loading={busy} disabled={manualCode.trim().length < 8} onPress={() => void lookup(manualCode.trim())} />
        }
      >
        <TextField
          label="Barcode number"
          value={manualCode}
          onChangeText={(text) => setManualCode(text.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder="The digits under the bars"
          autoFocus
          maxLength={14}
          returnKeyType="search"
          onSubmitEditing={() => void lookup(manualCode.trim())}
        />
        {problemPanel}
        <Button title="Use the camera" variant="ghost" icon="camera-outline" onPress={() => setManual(false)} />
      </Screen>
    )
  }

  if (!permission) return <LoadingView />

  if (!permission.granted) {
    return (
      <Screen>
        <EmptyState
          icon="camera-outline"
          title="Camera access is off"
          message={
            permission.canAskAgain
              ? 'Pantry needs the camera to read barcodes.'
              : 'Pantry needs the camera to read barcodes. Turn it on in the phone settings for this app.'
          }
          action={
            permission.canAskAgain
              ? { label: 'Allow camera', onPress: () => void requestPermission() }
              : { label: 'Open settings', onPress: () => void Linking.openSettings() }
          }
        />
        <Button title="Type the barcode instead" variant="ghost" onPress={() => setManual(true)} style={styles.center} />
      </Screen>
    )
  }

  return (
    <View style={styles.camera}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={busy || problem ? undefined : handleScanned}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.frame} pointerEvents="none" />
        <Text variant="bodyStrong" style={styles.hint} align="center">
          {busy ? 'Looking it up…' : 'Point the camera at the barcode'}
        </Text>
      </View>
      <View style={styles.bottom}>
        {problemPanel ?? (
          <Button title="Type the barcode instead" variant="secondary" icon="keypad-outline" fullWidth onPress={() => setManual(true)} />
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  camera: { flex: 1, backgroundColor: '#000' },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: spacing[4] },
  frame: { width: '80%', aspectRatio: 1.8, borderWidth: 2, borderColor: 'rgba(255,255,255,0.9)', borderRadius: radii.xl },
  hint: { color: colors.textInverse, paddingHorizontal: spacing[6] },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: spacing[4], paddingBottom: spacing[6] },
  problem: { gap: spacing[2], backgroundColor: colors.surface, borderRadius: radii.xl, padding: spacing[3] },
  row: { flexDirection: 'row', gap: spacing[2] },
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
})
