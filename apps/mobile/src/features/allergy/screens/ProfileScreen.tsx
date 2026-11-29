// /check/profile/[id]: add a person (id "new") or edit one. Port of the web's AllergyProfilePage.

import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useAllergyStore } from '@pantry/data'
import { Button, EmptyState, Screen, confirmDialog } from '@/ui'
import { ProfileEditor } from '../ProfileEditor'

function backToList() {
  if (router.canGoBack()) router.back()
  else router.replace('/check/profiles')
}

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const profiles = useAllergyStore((s) => s.profiles)
  const addProfile = useAllergyStore((s) => s.addProfile)
  const updateProfile = useAllergyStore((s) => s.updateProfile)
  const deleteProfile = useAllergyStore((s) => s.deleteProfile)

  const isNew = !id || id === 'new'
  const existing = isNew ? undefined : profiles.find((p) => p.id === id)

  if (!isNew && !existing) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Person not found' }} />
        <EmptyState icon="person-outline" title="Person not found" message="They may have been deleted on another device." />
        <Button title="Back to allergy profiles" fullWidth onPress={() => router.replace('/check/profiles')} />
      </Screen>
    )
  }

  const onDelete = async () => {
    if (!existing) return
    const ok = await confirmDialog({
      title: `Delete ${existing.name}?`,
      message: 'Their allergies are removed for the whole household.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!ok) return
    deleteProfile(existing.id)
    backToList()
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? existing.name : 'New person' }} />
      <ProfileEditor
        key={existing?.id ?? 'new'}
        initial={existing}
        existingCount={profiles.length}
        onCancel={backToList}
        onSave={(input) => {
          if (existing) updateProfile(existing.id, input)
          else addProfile(input)
          backToList()
        }}
        onDelete={existing ? () => void onDelete() : undefined}
      />
    </Screen>
  )
}
