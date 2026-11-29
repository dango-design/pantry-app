// A tall button with a title and a line saying what it does, for sheets that ask
// the person to pick one of two actions.

import { Platform, Pressable, StyleSheet, View } from 'react-native'
import { Text, colors, radii, spacing } from '@/ui'

interface ChoiceButtonProps {
  title: string
  detail: string
  primary?: boolean
  onPress: () => void
}

export function ChoiceButton({ title, detail, primary = false, onPress }: ChoiceButtonProps) {
  return (
    <View style={[styles.clip, primary ? styles.primary : styles.secondary]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${detail}`}
        android_ripple={{ color: primary ? colors.rippleInverse : colors.ripple }}
        style={({ pressed }) => [styles.button, pressed && Platform.OS === 'ios' && styles.pressed]}
      >
        <Text variant="subheading" style={{ color: primary ? colors.textInverse : colors.text }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: primary ? 'rgba(255,255,255,0.75)' : colors.textSecondary }}>
          {detail}
        </Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  clip: { borderRadius: radii.lg, overflow: 'hidden', borderWidth: 1 },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  secondary: { backgroundColor: colors.primarySoft, borderColor: colors.primaryMuted },
  button: { minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 2, padding: spacing[3] },
  pressed: { opacity: 0.85 },
})
