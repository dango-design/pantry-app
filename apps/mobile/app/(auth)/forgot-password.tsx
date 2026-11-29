// Ask Supabase to email a password reset link. The link opens the web app, where the new password is set.

import { useState } from 'react'
import { StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { useAuth } from '@pantry/data'
import { Button, Card, Notice, Screen, Text, TextField, spacing } from '@/ui'
import { looksLikeEmail, plainAuthError } from '@/authErrors'

export default function ForgotPasswordScreen() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async () => {
    if (!looksLikeEmail(email)) return setError('Enter the email address you signed up with.')
    setError(null)
    setBusy(true)
    const { error: resetError } = await resetPassword(email.trim())
    setBusy(false)
    if (resetError) setError(plainAuthError(resetError))
    else setSent(true)
  }

  return (
    <Screen refreshable={false} syncBanner={false}>
      <Card style={styles.card}>
        {sent ? (
          <>
            <Notice tone="success" message={`If ${email.trim()} has an account, a reset link is on its way.`} />
            <Text tone="secondary">Open the link, choose a new password, then sign in here with it.</Text>
            <Button title="Back to sign in" variant="secondary" onPress={() => router.back()} fullWidth />
          </>
        ) : (
          <>
            <Text tone="secondary">Enter your email and we'll send you a link to choose a new password.</Text>
            {error && <Notice tone="error" message={error} />}
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              onSubmitEditing={submit}
              editable={!busy}
            />
            <Button title="Send reset link" onPress={submit} loading={busy} fullWidth />
          </>
        )}
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing[3] },
})
