// A view that adds bottom padding equal to the part of it the on-screen keyboard covers, so its
// content (a scroll view, a pinned button) stays above the keyboard. Screen and BottomSheet use it;
// screens should not need it directly.
//
// Why not React Native's KeyboardAvoidingView:
// - The app draws edge-to-edge on Android (always on in Expo SDK 58), so Android no longer shrinks
//   the window for the keyboard. Keyboard avoidance has to happen in the app on Android too, the
//   same way as on iOS.
// - KeyboardAvoidingView works out the overlap from its position inside its parent, not on the
//   screen, so under a header or above a tab bar it pads by the wrong amount unless each screen
//   passes the right offset. This view measures where it is on the screen instead.
//
// It works whether or not the window shrinks: if the window already shrank, the view ends above the
// keyboard and the padding is 0. Give it flex: 1 (or a fixed size) so the padding goes inside it.
//
// Known gap: React Native sends no keyboard events for text fields inside a Modal on Android, so a
// BottomSheet with a text field may still sit under the keyboard there. Not tested on a device yet.

import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import {
  Dimensions,
  Keyboard,
  LayoutAnimation,
  Platform,
  View,
  type KeyboardEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

export interface KeyboardAvoiderProps {
  children: ReactNode
  style?: StyleProp<ViewStyle>
}

const SHOW_EVENT = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow'
const HIDE_EVENT = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide'

/** The top of the keyboard on the screen, from a keyboard event */
function keyboardTop(event: Pick<KeyboardEvent, 'endCoordinates'>): number {
  const { screenY, height } = event.endCoordinates
  // iOS reports screenY 0 when "Prefer Cross-Fade Transitions" is on
  return screenY > 0 ? screenY : Dimensions.get('window').height - height
}

function animateNext(event: KeyboardEvent | null) {
  // iOS gives the keyboard's own duration and curve; Android gives 0, so no animation there
  if (!event?.duration || !event.easing) return
  const duration = Math.max(event.duration, 10)
  LayoutAnimation.configureNext({
    duration,
    update: { duration, type: LayoutAnimation.Types[event.easing] ?? LayoutAnimation.Types.keyboard },
  })
}

export function KeyboardAvoider({ children, style }: KeyboardAvoiderProps) {
  const ref = useRef<ComponentRef<typeof View>>(null)
  // Where the keyboard starts on the screen, or null while it is closed
  const top = useRef<number | null>(null)
  const [inset, setInset] = useState(0)

  const update = useCallback((event: KeyboardEvent | null) => {
    const keyboardY = top.current
    if (keyboardY === null) {
      setInset((current) => {
        if (current !== 0) animateNext(event)
        return 0
      })
      return
    }
    ref.current?.measureInWindow((_x, y, _width, height) => {
      // Ignore the keyboard if it changed again while this was measuring
      if (top.current !== keyboardY) return
      const next = Math.max(0, Math.round(y + height - keyboardY))
      setInset((current) => {
        if (current !== next) animateNext(event)
        return next
      })
    })
  }, [])

  useEffect(() => {
    const show = Keyboard.addListener(SHOW_EVENT, (event) => {
      top.current = keyboardTop(event)
      update(event)
    })
    const hide = Keyboard.addListener(HIDE_EVENT, (event) => {
      top.current = null
      update(event)
    })
    // A screen opened while the keyboard is already up
    const metrics = Keyboard.isVisible() ? Keyboard.metrics() : undefined
    if (metrics) {
      top.current = keyboardTop({ endCoordinates: metrics })
      update(null)
    }
    return () => {
      show.remove()
      hide.remove()
    }
  }, [update])

  return (
    <View
      ref={ref}
      style={[style, inset > 0 ? { paddingBottom: inset } : null]}
      // The view moved or changed size (a banner appeared, the window shrank): measure again
      onLayout={() => {
        if (top.current !== null) update(null)
      }}
    >
      {children}
    </View>
  )
}
