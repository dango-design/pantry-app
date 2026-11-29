// Colors and icons for allergy verdicts. The colors live in @pantry/tokens (`verdict` and `allergy`),
// which copy the Tailwind shades the web app's verdictStyle.ts and AllergyResult.tsx use.
//
// A verdict always shows a shield icon and words, never color alone. The shield keeps verdicts apart
// from pantry's freshness colors, which use the same green, yellow and red. Ionicons has no shield with
// an X or a "!", so these come from MaterialCommunityIcons (also part of @expo/vector-icons).

import type { ComponentProps } from 'react'
import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons'
import { allergy, verdict } from '@pantry/tokens'
import type { Verdict } from '@pantry/core/allergy/types'

export type VerdictIconName = ComponentProps<typeof MaterialCommunityIcons>['name']

export const VERDICT_ICON: Record<Verdict, VerdictIconName> = {
  red: 'shield-remove',
  yellow: 'shield-alert',
  green: 'shield-check',
  unknown: 'shield-outline',
}

/** Badge colors: background, text and border. */
export const VERDICT_COLORS: Record<Verdict, { background: string; text: string; border: string }> = verdict

/** Text color for one reason line under a person. Same as the badge text. */
export const LINE_COLOR: Record<Verdict, string> = {
  red: VERDICT_COLORS.red.text,
  yellow: VERDICT_COLORS.yellow.text,
  unknown: VERDICT_COLORS.unknown.text,
  green: VERDICT_COLORS.green.text,
}

/** Other colors the allergy screens use. */
export const ALLERGY_COLORS = allergy
