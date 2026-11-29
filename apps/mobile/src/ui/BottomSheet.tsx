// A panel that slides up from the bottom over a dimmed backdrop. Built on React Native's Modal, so it works in Expo Go.
// Android's back button and a tap on the backdrop both call onClose. The sheet moves up above the
// keyboard when a field in it has focus (see KeyboardAvoider for the Android caveat).

import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { IconButton } from './IconButton'
import { KeyboardAvoider } from './KeyboardAvoider'
import { Text } from './Text'
import { colors, radii, spacing } from './theme'

export interface BottomSheetProps {
  visible: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  /** Pinned under the scrolling content, above the bottom safe area (for a main button) */
  footer?: ReactNode
  /** Wrap the content in a ScrollView. Turn off when the content is a FlatList (give it keyboardShouldPersistTaps="handled"). Default true. */
  scroll?: boolean
}

export function BottomSheet({ visible, onClose, title, children, footer, scroll = true }: BottomSheetProps) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const progress = useRef(new Animated.Value(0)).current
  // Stay mounted while the closing animation runs
  const [mounted, setMounted] = useState(visible)

  useEffect(() => {
    if (visible) {
      setMounted(true)
      Animated.timing(progress, { toValue: 1, duration: 220, useNativeDriver: true }).start()
    } else {
      Animated.timing(progress, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false)
      })
    }
  }, [visible, progress])

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] })

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <KeyboardAvoider style={styles.frame}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable style={styles.fill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[styles.sheet, { maxHeight: height * 0.9, paddingBottom: insets.bottom, transform: [{ translateY }] }]}
          accessibilityViewIsModal
        >
          <View style={styles.handle} />
          {title ? (
            <View style={styles.header}>
              <Text variant="subheading" style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              <IconButton icon="close" onPress={onClose} accessibilityLabel="Close" />
            </View>
          ) : null}
          {scroll ? (
            <ScrollView
              style={styles.body}
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.body, styles.bodyContent]}>{children}</View>
          )}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoider>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // The sheet sits at the bottom in normal layout (not absolute), so the keyboard padding moves it up
  frame: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: colors.backdrop },
  sheet: {
    // Shrinks to fit above the keyboard; the body scrolls
    flexShrink: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii['2xl'],
    borderTopRightRadius: radii['2xl'],
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.neutral[300],
    marginTop: spacing[2],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing[4],
    paddingRight: spacing[1],
    minHeight: 52,
  },
  title: { flex: 1 },
  body: { flexShrink: 1 },
  bodyContent: { paddingHorizontal: spacing[4], paddingBottom: spacing[4], gap: spacing[3] },
  footer: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
})
