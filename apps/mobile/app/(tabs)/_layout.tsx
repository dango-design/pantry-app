// The four tabs. Each tab folder has its own Stack, so its screens can push detail pages
// and keep the tab bar. Owned by the app shell; screen agents do not edit it.
//
// App-wide work that needs a signed-in or demo session runs here, once, whichever tab is
// open: useStapleAutoAdd keeps low staples on the shopping list.

import type { ColorValue } from 'react-native'
import { Tabs } from 'expo-router/js-tabs'
import { Icon, colors, type IconName } from '@/ui'
import { useStapleAutoAdd } from '@/hooks/useStapleAutoAdd'

function tabIcon(name: IconName) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon name={name} size={size} color={typeof color === 'string' ? color : undefined} />
  }
}

export default function TabsLayout() {
  useStapleAutoAdd()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSubtle,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.divider },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '500' },
      }}
    >
      <Tabs.Screen name="pantry" options={{ title: 'Pantry', tabBarIcon: tabIcon('file-tray-stacked-outline') }} />
      <Tabs.Screen name="plan" options={{ title: 'Plan', tabBarIcon: tabIcon('calendar-outline') }} />
      <Tabs.Screen name="shopping" options={{ title: 'Shopping', tabBarIcon: tabIcon('cart-outline') }} />
      <Tabs.Screen name="check" options={{ title: 'Check', tabBarIcon: tabIcon('shield-checkmark-outline') }} />
    </Tabs>
  )
}
