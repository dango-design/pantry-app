// The Plan tab's Stack. Owned by the Plan agent.

import { StyleSheet, View } from 'react-native'
import { Stack, router } from 'expo-router'
import { Button, HeaderSettingsButton, stackScreenOptions } from '@/ui'

// Deep links to a detail screen still get the tab's first screen underneath, so back works
export const unstable_settings = { anchor: 'index' }

// The week plan's header: a way to the recipe list, then the settings gear every tab has
function PlanHeaderRight() {
  return (
    <View style={styles.headerRight}>
      <Button title="Recipes" icon="book-outline" variant="ghost" size="sm" onPress={() => router.push('/plan/recipes')} />
      <HeaderSettingsButton />
    </View>
  )
}

export default function PlanLayout() {
  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="index" options={{ title: 'Meal plan', headerRight: () => <PlanHeaderRight /> }} />
      <Stack.Screen name="recipes" options={{ title: 'Recipes' }} />
      <Stack.Screen name="recipe/[id]" options={{ title: 'Recipe' }} />
      <Stack.Screen name="recipe/edit" options={{ title: 'New recipe' }} />
      <Stack.Screen name="recipe/cook" options={{ title: 'I made this' }} />
    </Stack>
  )
}

const styles = StyleSheet.create({
  headerRight: { flexDirection: 'row', alignItems: 'center' },
})
