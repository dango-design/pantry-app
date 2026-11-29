// The outer frame for every screen: gray background, safe-area padding, the sync banner, and (by default)
// a scroll view with pull-to-refresh that calls syncNow().
//
// It keeps text fields and the footer above the keyboard on both platforms (see KeyboardAvoider), and
// a tap on a button while the keyboard is open reaches the button. Screens with text fields need no
// keyboard code of their own. A screen that draws its own list (scroll={false}) should set
// keyboardShouldPersistTaps="handled" on it.

import type { ComponentRef, ReactNode, Ref } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { SafeAreaView, type Edge } from 'react-native-safe-area-context'
import { KeyboardAvoider } from './KeyboardAvoider'
import { SyncBanner } from './SyncBanner'
import { useSyncRefresh } from './useSyncRefresh'
import { colors, screenPadding, spacing } from './theme'

export interface ScreenProps {
  children: ReactNode
  /** Wrap the content in a ScrollView. Turn off when the screen is a FlatList (use useSyncRefresh for its pull-to-refresh). Default true. */
  scroll?: boolean
  /** Pull down to sync. Default true when scrolling. */
  refreshable?: boolean
  /** What pull-to-refresh runs. Default syncNow(). */
  onRefresh?: () => Promise<void> | void
  /** 16 of side padding and a 12 gap between children. Default true. */
  padded?: boolean
  /**
   * Safe-area sides to pad. Default left, right and bottom: the header covers the top.
   * Screens with no header (sign-in) pass ['top', 'left', 'right', 'bottom'].
   */
  edges?: Edge[]
  /** Show the offline / sync problem strip at the top. Default true. */
  syncBanner?: boolean
  /** Pinned under the content and above the keyboard, for the main action buttons. Children stack with an 8 gap. */
  footer?: ReactNode
  contentStyle?: StyleProp<ViewStyle>
  /** The scroll view, for scrolling from code (for example to today's card). Only with scroll on. */
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>
}

export function Screen({
  children,
  scroll = true,
  refreshable = scroll,
  onRefresh,
  padded = true,
  edges = ['left', 'right', 'bottom'],
  syncBanner = true,
  footer,
  contentStyle,
  scrollRef,
}: ScreenProps) {
  const { refreshing, onRefresh: refresh } = useSyncRefresh(onRefresh)
  const inner = [padded && styles.padded, contentStyle]

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {syncBanner && <SyncBanner />}
      <KeyboardAvoider style={styles.fill}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            style={styles.fill}
            contentContainerStyle={[styles.scrollContent, ...inner]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              refreshable ? (
                <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} tintColor={colors.primary} />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.fill, ...inner]}>{children}</View>
        )}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoider>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingVertical: spacing[4] },
  padded: { paddingHorizontal: screenPadding, gap: spacing[3] },
  footer: {
    paddingHorizontal: screenPadding,
    paddingVertical: spacing[3],
    gap: spacing[2],
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
})
