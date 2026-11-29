// Colors for the Pantry tab's status pills, tile status lines and small bars.
// They follow the web app's Tailwind classes (StatusPill, SummaryTile). Orange has no
// token in @pantry/tokens, so its two values are written here.

import type { PillTone } from '@pantry/core/pantryOverview'
import { colors } from '@/ui'

const ORANGE_TEXT = '#C2410C' // orange-700
const ORANGE_SOFT = '#FFF7ED' // orange-50

/** Background and text for a pill ("3 days", "4 soon", "On your list") */
export const PILL_COLORS: Record<PillTone, { background: string; text: string }> = {
  red: { background: '#FEF2F2', text: colors.dangerText },
  orange: { background: ORANGE_SOFT, text: ORANGE_TEXT },
  yellow: { background: colors.warningSoft, text: colors.warning },
  green: { background: colors.successSoft, text: colors.success },
  grey: { background: colors.neutral[100], text: colors.neutral[600] },
}

/** Tone of a tile's status line or a bar segment */
export type TileTone = 'red' | 'orange' | 'yellow' | 'green' | 'muted'

export const TONE_TEXT: Record<TileTone, string> = {
  red: colors.dangerText,
  orange: ORANGE_TEXT,
  yellow: colors.warning,
  green: colors.success,
  muted: colors.textSecondary,
}

export const TONE_FILL: Record<TileTone, string> = {
  red: colors.freshness.expired,
  orange: colors.freshness.expiring,
  yellow: colors.freshness.useSoon,
  green: colors.freshness.fresh,
  muted: colors.neutral[400],
}
