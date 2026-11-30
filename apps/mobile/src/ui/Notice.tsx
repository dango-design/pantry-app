// A colored box with an icon and a sentence, for an error, a warning or a note inside a screen or form.

import { useEffect } from 'react'
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native'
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
  // What a screen reader says for an error box: the title, then the message.
  const alertLabel = isError ? [title, message].filter(Boolean).join(', ') : undefined

  // iOS only: asks VoiceOver to read an error out when it appears or its text changes. iOS ignores
  // accessibilityLiveRegion and the alert role does not announce anything there. Android must not
  // run this, because TalkBack already reads the box out and would say it twice.
  useEffect(() => {
    if (Platform.OS !== 'ios' || !alertLabel) return
    // queue: wait for current speech, so two errors on one screen do not cut each other off.
    AccessibilityInfo.announceForAccessibilityWithOptions(alertLabel, { queue: true })
  }, [alertLabel])

  return (
    <View
      style={[styles.box, { backgroundColor: look.background }]}
      // A screen reader treats an error box as one alert.
      // The alert role has no effect unless the View is also `accessible`.
      accessible={isError ? true : undefined}
      accessibilityRole={isError ? 'alert' : undefined}
      accessibilityLabel={alertLabel}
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
