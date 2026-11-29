// Create an account. Supabase emails a confirmation link; after that the person signs in.

import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { useAuth } from '@pantry/data'
import { Button, Card, Icon, Notice, Screen, Text, TextField, colors, spacing } from '@/ui'
import { looksLikeEmail, plainAuthError } from '@/authErrors'

export default function SignUpScreen() {
  const { signUp } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async () => {
    if (name.trim().length < 2) return setError('Enter your name (at least 2 letters).')
    if (!looksLikeEmail(email)) return setError("That email address doesn't look right.")
    if (password.length < 6) return setError('Choose a password with at least 6 characters.')
    setError(null)
    setBusy(true)
    const { error: signUpError } = await signUp(email.trim(), password, name.trim())
    setBusy(false)
    if (signUpError) setError(plainAuthError(signUpError))
    else setSent(true)
  }

  if (sent) {
    return (
      <Screen refreshable={false} syncBanner={false}>
        <Card style={styles.card}>
          <View style={styles.doneIcon}>
            <Icon name="mail-outline" size={28} color={colors.success} />
          </View>
          <Text variant="heading" align="center">
            Check your email
          </Text>
          <Text tone="secondary" align="center">
            We sent a confirmation link to {email.trim()}. Open it, then come back and sign in.
          </Text>
          <Button title="Back to sign in" variant="secondary" onPress={() => router.back()} fullWidth />
        </Card>
      </Screen>
    )
  }

  return (
    <Screen refreshable={false} syncBanner={false}>
      <Card style={styles.card}>
        {error && <Notice tone="error" message={error} />}
        <TextField label="Your name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" editable={!busy} />
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          editable={!busy}
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          hint="At least 6 characters"
          onSubmitEditing={submit}
          editable={!busy}
        />
        <Button title="Create account" onPress={submit} loading={busy} fullWidth />
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing[3] },
  doneIcon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
