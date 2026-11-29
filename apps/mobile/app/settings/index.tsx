// Settings: account, household name and size, sync status, allergy profiles, sign out.
// Owned by the app shell.

import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { formatDistanceToNow, parseISO } from 'date-fns'
import {
  DEMO_HOUSEHOLD,
  getCurrentHousehold,
  syncNow,
  updateHousehold,
  useAuth,
  usePantryStore,
  useSyncStatus,
  type HouseholdRow,
  type SyncState,
} from '@pantry/data'
import { clampHouseholdSize, MAX_HOUSEHOLD_SIZE } from '@pantry/core/foodRoles'
import {
  Button,
  Card,
  ListRow,
  Notice,
  Screen,
  SectionHeader,
  Stepper,
  Text,
  TextField,
  confirmDialog,
  spacing,
} from '@/ui'

export default function SettingsScreen() {
  const { user, isDemoMode, signOut, householdId } = useAuth()
  const [signingOut, setSigningOut] = useState(false)

  const name = user?.user_metadata?.display_name
  const accountTitle = isDemoMode ? 'Demo' : typeof name === 'string' && name ? name : 'Signed in'
  const accountSubtitle = isDemoMode ? 'No account. Data stays on this phone.' : user?.email ?? ''

  const handleSignOut = async () => {
    const ok = await confirmDialog({
      title: isDemoMode ? 'Leave the demo?' : 'Sign out?',
      message: isDemoMode
        ? 'The demo data stays on this phone for next time.'
        : 'Your household stays in the cloud. Changes not sent yet go out the next time you sign in.',
      confirmLabel: isDemoMode ? 'Leave demo' : 'Sign out',
      destructive: true,
    })
    if (!ok) return
    setSigningOut(true)
    try {
      await signOut()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <Screen>
      <SectionHeader title="Account" />
      <Card padded={false}>
        <ListRow icon={isDemoMode ? 'play-outline' : 'person-outline'} title={accountTitle} subtitle={accountSubtitle} />
      </Card>

      <SectionHeader title="Household" />
      <HouseholdSection key={householdId ?? 'demo'} isDemoMode={isDemoMode} userId={user?.id ?? null} />

      {!isDemoMode && (
        <>
          <SectionHeader title="Sync" />
          <SyncSection />
        </>
      )}

      <SectionHeader title="Allergies" />
      <Card padded={false}>
        <ListRow
          icon="shield-checkmark-outline"
          title="Allergy profiles"
          subtitle="People and the foods they avoid"
          onPress={() => router.push('/check/profiles')}
        />
      </Card>

      <Card padded={false} style={styles.signOut}>
        <ListRow
          icon="log-out-outline"
          title={isDemoMode ? 'Leave demo' : 'Sign out'}
          danger
          disabled={signingOut}
          onPress={handleSignOut}
          chevron={false}
        />
      </Card>

      <Text variant="caption" tone="subtle" align="center">
        Pantry {Constants.expoConfig?.version ?? ''}
      </Text>
    </Screen>
  )
}

/**
 * Household name and "people eating at home". Mirrors the web Household page:
 * the size is always saved on this phone; the owner also saves it to the
 * household, and only the owner can rename it.
 */
function HouseholdSection({ isDemoMode, userId }: { isDemoMode: boolean; userId: string | null }) {
  const householdSize = usePantryStore((state) => state.householdSize)
  const setHouseholdSize = usePantryStore((state) => state.setHouseholdSize)
  const [household, setHousehold] = useState<HouseholdRow | null>(null)
  const [loading, setLoading] = useState(!isDemoMode)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (isDemoMode) return
    setLoading(true)
    setLoadError(null)
    try {
      const row = await getCurrentHousehold()
      setHousehold(row)
      // The saved household size wins over the one on this phone
      if (row && typeof row.size === 'number') setHouseholdSize(row.size)
      if (!row) setLoadError("Couldn't load your household. Check your connection and try again.")
    } catch (error) {
      console.warn('Could not load household:', error)
      setLoadError("Couldn't load your household. Check your connection and try again.")
    } finally {
      setLoading(false)
    }
  }, [isDemoMode, setHouseholdSize])

  useEffect(() => {
    void load()
  }, [load])

  const isOwner = !isDemoMode && household !== null && household.owner_id === userId
  const householdName = isDemoMode ? DEMO_HOUSEHOLD.name : household?.name ?? (loading ? 'Loading…' : 'Unknown')

  const changeSize = async (next: number) => {
    const size = clampHouseholdSize(next)
    setHouseholdSize(size)
    if (!isOwner || !household) return
    try {
      await updateHousehold(household.id, { size })
      setHousehold({ ...household, size })
    } catch (error) {
      // Before the size column exists this fails; the phone's copy is still used
      console.warn('Household size saved on this phone only:', error)
    }
  }

  const saveName = async () => {
    const trimmed = draftName.trim()
    if (!household || !trimmed) return
    setSaving(true)
    setSaveError(null)
    try {
      await updateHousehold(household.id, { name: trimmed })
      setHousehold({ ...household, name: trimmed })
      setEditing(false)
    } catch (error) {
      console.warn('Could not rename household:', error)
      setSaveError("Couldn't save the new name. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card padded={false}>
      {editing ? (
        <View style={styles.editName}>
          {saveError && <Notice tone="error" message={saveError} />}
          <TextField label="Household name" value={draftName} onChangeText={setDraftName} autoFocus editable={!saving} />
          <View style={styles.editButtons}>
            <Button title="Cancel" variant="ghost" size="sm" onPress={() => setEditing(false)} />
            <Button title="Save" size="sm" onPress={saveName} loading={saving} disabled={!draftName.trim()} />
          </View>
        </View>
      ) : (
        <ListRow
          icon="home-outline"
          title={householdName}
          subtitle={isDemoMode ? 'Demo household' : isOwner ? 'You own this household' : 'Household name'}
          right={
            isOwner ? (
              <Button
                title="Rename"
                variant="secondary"
                size="sm"
                onPress={() => {
                  setDraftName(household?.name ?? '')
                  setSaveError(null)
                  setEditing(true)
                }}
              />
            ) : undefined
          }
        />
      )}
      <ListRow
        divider
        icon="people-outline"
        title="People eating at home"
        subtitle={
          isDemoMode || isOwner
            ? 'Used to work out how many dinners your pantry holds'
            : 'Saved on this phone. The household owner sets it for everyone.'
        }
        right={
          <Stepper
            value={householdSize}
            min={1}
            max={MAX_HOUSEHOLD_SIZE}
            label="People eating at home"
            onChange={(next) => void changeSize(next)}
          />
        }
      />
      {loadError && (
        <View style={styles.loadError}>
          <Notice tone="error" message={loadError} />
          <Button title="Try again" variant="secondary" size="sm" onPress={load} />
        </View>
      )}
    </Card>
  )
}

const STATUS_TEXT: Record<SyncState['status'], string> = {
  idle: 'Up to date',
  syncing: 'Syncing…',
  offline: 'Offline. Changes are kept on this phone.',
  error: 'Some changes could not be saved',
}

/** Sync status from the data layer, in words, with a button to sync now. */
function SyncSection() {
  const { status, pending, lastError, missingTables, lastHydratedAt } = useSyncStatus()
  const [syncing, setSyncing] = useState(false)

  const lastLoaded = lastHydratedAt ? `Last loaded ${formatDistanceToNow(parseISO(lastHydratedAt), { addSuffix: true })}` : 'Not loaded yet'
  const waiting = pending === 0 ? 'Nothing waiting to send' : pending === 1 ? '1 change waiting to send' : `${pending} changes waiting to send`

  const runSync = async () => {
    setSyncing(true)
    try {
      await syncNow()
    } finally {
      setSyncing(false)
    }
  }

  return (
    <Card style={styles.sync}>
      <Text variant="bodyStrong">{STATUS_TEXT[status]}</Text>
      <Text tone="secondary">
        {waiting}. {lastLoaded}.
      </Text>
      {lastError && <Notice tone="error" message={lastError} />}
      {missingTables.length > 0 && (
        <Notice
          tone="warning"
          message={`The server is missing some tables (${missingTables.join(', ')}). That data stays on this phone until the server is updated.`}
        />
      )}
      <Button title="Sync now" icon="sync-outline" variant="secondary" onPress={runSync} loading={syncing || status === 'syncing'} />
    </Card>
  )
}

const styles = StyleSheet.create({
  signOut: { marginTop: spacing[4] },
  editName: { padding: spacing[4], gap: spacing[3] },
  editButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing[2] },
  loadError: { padding: spacing[4], paddingTop: 0, gap: spacing[2] },
  sync: { gap: spacing[2] },
})
