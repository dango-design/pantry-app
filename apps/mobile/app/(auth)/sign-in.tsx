// Sign in with email and password, or try the app without an account.

import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { isCloudConfigured, useAuth } from '@pantry/data'
import { Button, Card, Icon, Notice, Screen, Text, TextField, colors, spacing } from '@/ui'
import { looksLikeEmail, plainAuthError } from '@/authErrors'

export default function SignInScreen() {
  const { signIn, signInDemo } = useAuth()
  const cloud = isCloudConfigured()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (!looksLikeEmail(email)) return setError('Enter your email address.')
    if (!password) return setError('Enter your password.')
    setError(null)
    setBusy(true)
    const { error: signInError } = await signIn(email.trim(), password)
    setBusy(false)
    // On success the root layout moves to the tabs by itself
    if (signInError) setError(plainAuthError(signInError))
  }

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} refreshable={false} syncBanner={false}>
      <View style={styles.brand}>
        <View style={styles.logo}>
          <Icon name="basket-outline" size={32} color={colors.textInverse} />
        </View>
        <Text variant="title">Pantry</Text>
        <Text tone="secondary" align="center">
          Know what's in your kitchen, plan meals, and shop for what's missing.
        </Text>
      </View>

      <Button title="Try the demo (no account needed)" icon="play" size="lg" onPress={signInDemo} fullWidth />
      <Text variant="caption" tone="secondary" align="center">
        Demo data stays on this phone.
      </Text>

      <Card style={styles.card}>
        <Text variant="subheading">Sign in with email</Text>
        {!cloud && (
          <Notice
            tone="info"
            message="Sign-in is not set up in this copy of the app. Add the Supabase settings and restart Expo, or use the demo."
          />
        )}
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
          returnKeyType="next"
          editable={cloud && !busy}
        />
        <TextField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Your password"
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={cloud && !busy}
        />
        <Button title="Sign in" onPress={submit} loading={busy} disabled={!cloud} fullWidth />
        <View style={styles.links}>
          <Button title="Forgot password?" variant="ghost" size="sm" onPress={() => router.push('/forgot-password')} disabled={!cloud} />
          <Button title="Create account" variant="ghost" size="sm" onPress={() => router.push('/sign-up')} disabled={!cloud} />
        </View>
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', gap: spacing[2], paddingTop: spacing[8], paddingBottom: spacing[4] },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[2],
  },
  card: { gap: spacing[3], marginTop: spacing[4] },
  links: { flexDirection: 'row', justifyContent: 'space-between' },
})
