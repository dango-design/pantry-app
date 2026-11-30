// A colored box with an icon and a sentence, for an error, a warning or a note inside a screen or form.

import { StyleSheet, View } from 'react-native'
import { Icon, type IconName } from './Icon'
import { Text } from './Text'
import { colors, radii, spacing } from './theme'

export type NoticeTone = 'info' | 'error' | 'warning' | 'success'

export interface NoticeProps {
  message: string
  tone?: NoticeTone
  title?: string
}

const toneStyle: Record<NoticeTone, { background: string; text: string; icon: IconName }> = {
  info: { background: colors.infoSoft, text: colors.info, icon: 'information-circle-outline' },
  error: { background: colors.dangerSoft, text: colors.dangerText, icon: 'alert-circle-outline' },
  warning: { background: colors.warningSoft, text: colors.warning, icon: 'warning-outline' },
  success: { background: colors.successSoft, text: colors.success, icon: 'checkmark-circle-outline' },
}

export function Notice({ message, tone = 'info', title }: NoticeProps) {
  const look = toneStyle[tone]
  const isError = tone === 'error'
  return (
    <View
      style={[styles.box, { backgroundColor: look.background }]}
      // A screen reader treats an error box as one alert and reads the title, then the message.
      // The alert role has no effect unless the View is also `accessible`.
      accessible={isError ? true : undefined}
      accessibilityRole={isError ? 'alert' : undefined}
      accessibilityLabel={isError ? [title, message].filter(Boolean).join(', ') : undefined}
      // Android only: asks TalkBack to read the box out when it appears or its text changes.
      accessibilityLiveRegion={isError ? 'polite' : 'none'}
    >
      <Icon name={look.icon} size={20} color={look.text} />
      <View style={styles.text}>
        {title ? (
          <Text variant="bodyStrong" style={{ color: look.text }}>
            {title}
          </Text>
        ) : null}
        <Text variant="body" style={{ color: look.text }}>
          {message}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: spacing[2], padding: spacing[3], borderRadius: radii.lg },
  text: { flex: 1, gap: 2 },
})
