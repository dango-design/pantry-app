// Design values for the phone app, taken from @pantry/tokens so it matches the web app.
// Screens should use these instead of writing colors and sizes by hand.

import { category, fontSize, fontWeight, freshness, location, neutral, primary, radii, spacing } from '@pantry/tokens'

export const colors = {
  primary: primary.DEFAULT,
  primaryPressed: primary.hover,
  primarySoft: primary.soft,
  primaryMuted: primary.muted,
  /** Screen background behind cards */
  background: neutral[50],
  surface: neutral.white,
  border: neutral[200],
  divider: neutral[100],
  text: neutral[900],
  textSecondary: neutral[500],
  textSubtle: neutral[400],
  textInverse: neutral.white,
  danger: '#DC2626', // red-600, the web app's danger button
  dangerSoft: '#FEE2E2', // red-100
  dangerText: '#B91C1C', // red-700
  success: '#15803D', // green-700
  successSoft: '#DCFCE7', // green-100
  warning: '#A16207', // yellow-700
  warningSoft: '#FEF9C3', // yellow-100
  info: '#1D4ED8', // blue-700
  infoSoft: '#DBEAFE', // blue-100
  /** Ripple color for Pressable's android_ripple on light surfaces */
  ripple: 'rgba(0, 0, 0, 0.08)',
  /** Ripple color on dark (primary or danger) surfaces */
  rippleInverse: 'rgba(255, 255, 255, 0.24)',
  backdrop: 'rgba(17, 24, 39, 0.4)',
  neutral,
  category,
  freshness,
  location,
} as const

export { spacing, radii, fontSize, fontWeight }

/** The smallest touch target: 48dp, Android's guideline. */
export const touchTarget = 48

/** Horizontal padding for screen content. */
export const screenPadding = spacing[4]

/** The soft shadow the web app puts on cards (shadow-sm). */
export const cardShadow = {
  shadowColor: '#000',
  shadowOpacity: 0.05,
  shadowRadius: 2,
  shadowOffset: { width: 0, height: 1 },
  elevation: 1,
} as const
