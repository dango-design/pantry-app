// Root layout: sets up data, wraps the app in its providers, and decides
// which screens exist. Signed out: only the (auth) screens. Signed in or in
// demo mode: the tabs and Settings. Owned by the app shell; screen agents do not edit it.

// Must stay the first import: it configures @pantry/data before anything renders.
import '@/data'

import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { PantryAuthProvider, useAuth } from '@pantry/data'
import { Button, LoadingView, Notice, Text, colors, spacing, stackScreenOptions } from '@/ui'

// Keep the splash screen up until we know whether someone is signed in
void SplashScreen.preventAutoHideAsync().catch(() => {})

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider>
        <PantryAuthProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </PantryAuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

function RootNavigator() {
  const { user, loading, setupError } = useAuth()
  const [splashHidden, setSplashHidden] = useState(false)

  useEffect(() => {
    if (!loading && !splashHidden) {
      void SplashScreen.hideAsync().catch(() => {})
      setSplashHidden(true)
    }
  }, [loading, splashHidden])

  // True once the first sign-in check has finished. It never goes back to false.
  const [started, setStarted] = useState(!loading)
  if (!loading && !started) setStarted(true)

  const signedIn = user !== null

  // At startup, nothing renders until we know whether someone is signed in.
  // Stack.Protected has no "not known yet" state: a locked screen is replaced
  // with "/" straight away. If the Stack were mounted while `user` is still
  // null, a link the app was opened with (say, to a pantry item) would be
  // dropped. Expo Router keeps the link until the first navigator mounts, so
  // mounting the Stack later opens the linked screen.
  //
  // After that the Stack stays mounted so navigation keeps its place. When
  // sign-in or setup runs again later, a cover sits on top of it.
  if (!started) {
    return (
      <View style={styles.fill}>
        <LoadingView message="Opening your pantry…" />
      </View>
    )
  }

  return (
    <View style={styles.fill}>
      <Stack screenOptions={stackScreenOptions}>
        {/* Sends "/" to the right place. Also where the router lands when the guards change. */}
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
        </Stack.Protected>
      </Stack>
      {loading ? (
        <View style={styles.cover}>
          <LoadingView message="Opening your pantry…" />
        </View>
      ) : setupError ? (
        <View style={styles.cover}>
          <SetupErrorScreen message={setupError} />
        </View>
      ) : null}
    </View>
  )
}

/** Shown when the first sign-in setup failed and this phone has no saved household to open instead. */
function SetupErrorScreen({ message }: { message: string }) {
  const { retrySetup, signOut } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  return (
    <SafeAreaView style={styles.errorScreen}>
      <Text variant="heading">Your pantry didn't open</Text>
      <Notice tone="error" message={message} />
      <Button title="Try again" icon="refresh" onPress={retrySetup} fullWidth />
      <Button
        title="Sign out"
        variant="ghost"
        loading={signingOut}
        onPress={() => {
          setSigningOut(true)
          void signOut().finally(() => setSigningOut(false))
        }}
        fullWidth
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
  errorScreen: { flex: 1, justifyContent: 'center', gap: spacing[4], padding: spacing[6] },
})
