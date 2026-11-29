// Pantry design tokens. Plain objects with no imports, so any bundler can read them:
// the web app's Tailwind config, Vite, and later the phone app's Metro bundler.
//
// Three kinds of token live here:
// - Colors the web app's Tailwind config reads from this file (primary, category,
//   freshness, location, fontFamily). Change them here and the web app changes too.
// - Colors that @pantry/core hands to both apps through its constants (categoryTone,
//   role, and the storage colors in location) and the phone app's allergy colors
//   (verdict, allergy, profileColors). This file is the only place their values live.
// - Values that copy Tailwind's defaults for the classes the web app uses most
//   (neutral grays, radii, spacing, font sizes, font weights). Tailwind does not read
//   these; they are here so the phone app can match the web app's look. Each is
//   marked "matches web's usage".
//
// Sizes are in pixels (1rem = 16px), which is what React Native expects.

/** Brand primary (charcoal). Used for filled buttons, selected chips, focus rings and the add button. */
export const primary = {
  DEFAULT: '#2F2F33', // charcoal, softer than zinc-900 (13:1 on white): filled buttons, selected chips, active tab
  hover: '#45454B', // one step lighter: hover on filled primary, hover on primary text
  soft: '#F4F4F5', // zinc-100: tinted backgrounds (tags, quick-add tiles)
  muted: '#E4E4E7', // zinc-200: hover on soft backgrounds, step badges
} as const

/** One color per food category (from Figma and the spec). */
export const category = {
  produce: '#22C55E',
  dairy: '#3B82F6',
  meat: '#EF4444',
  seafood: '#06B6D4',
  bakery: '#F59E0B',
  frozen: '#6366F1',
  pantry: '#8B5CF6',
  beverages: '#EC4899',
  condiments: '#F97316',
  snacks: '#84CC16',
  prepared: '#14B8A6',
  other: '#6B7280',
} as const

/**
 * A darker shade (Tailwind 700) of each category color. It is the background of a
 * selected category chip, so white text on it must reach at least 4.5:1.
 */
export const categoryChip = {
  produce: '#15803D',
  dairy: '#1D4ED8',
  meat: '#B91C1C',
  seafood: '#0E7490',
  bakery: '#B45309',
  frozen: '#4338CA',
  pantry: '#6D28D9',
  beverages: '#BE185D',
  condiments: '#C2410C',
  snacks: '#4D7C0F',
  prepared: '#0F766E',
  other: '#374151',
} as const

/** How close an item is to its date. */
export const freshness = {
  fresh: '#22C55E',
  useSoon: '#EAB308',
  expiring: '#F97316',
  expired: '#EF4444',
} as const

/**
 * Text colors for the "days left" label. Darker than `freshness` so the text reaches
 * at least 4.5:1 on white.
 */
export const freshnessText = {
  warning: '#C2410C', // orange-700, 5.2:1 on white
  urgent: '#DC2626', // red-600, 4.8:1 on white
} as const

/** One color per storage location. */
export const location = {
  refrigerator: '#3B82F6',
  freezer: '#6366F1',
  pantry: '#8B5CF6',
  counter: '#F59E0B',
  spice_rack: '#EC4899',
} as const

/**
 * Softer per-category tones for item cards and image placeholders (the vibrant `category`
 * colors stay on chips and badges). strip: the card's color strip, tint: placeholder tile
 * background, ink: placeholder icon (at least 4.5:1 on tint). @pantry/core's CATEGORY_TONES
 * reads these.
 */
export const categoryTone = {
  produce: { strip: '#48dc8d', tint: '#E6F7EC', ink: '#1E7A4A' },
  dairy: { strip: '#a2b8f1', tint: '#EDF1FD', ink: '#3557B7' },
  meat: { strip: '#f4a4a4', tint: '#FDEEEE', ink: '#A8433B' },
  seafood: { strip: '#88d4e8', tint: '#E7F6FA', ink: '#1C6F86' },
  bakery: { strip: '#f0cc88', tint: '#FCF4E4', ink: '#8A5A12' },
  frozen: { strip: '#b0b4f8', tint: '#EEEFFE', ink: '#4549B5' },
  pantry: { strip: '#c4b0f8', tint: '#F2EEFE', ink: '#6345B8' },
  beverages: { strip: '#f0a8c8', tint: '#FCEEF4', ink: '#A33A6A' },
  condiments: { strip: '#f4b888', tint: '#FDF1E7', ink: '#9A4F17' },
  snacks: { strip: '#b8dc78', tint: '#F1F8E4', ink: '#4F7215' },
  prepared: { strip: '#88d8c8', tint: '#E6F7F3', ink: '#1D7465' },
  other: { strip: '#b8bcc4', tint: '#F1F2F4', ink: '#4B5160' },
} as const

/** One color per food role (main, base, ...), for the role bar, its legend and the meters. @pantry/core's ROLE_COLORS reads these. */
export const role = {
  main: '#E0533D',
  base: '#C9962A',
  produce: '#3FA45B',
  breakfast: '#4F86E8',
  snack: '#9A6FD8',
  flavor: '#B5B5BF',
  drink: '#2BA9BF',
} as const

/**
 * Allergy verdict badges: background, text and border. They copy the Tailwind shades the
 * web app's verdictStyle.ts uses (named next to each), so both apps show the same colors.
 * A verdict always also shows a shield icon and words, never color alone.
 */
export const verdict = {
  red: { background: '#FEF2F2', text: '#991B1B', border: '#FCA5A5' }, // red-50, red-800, red-300
  yellow: { background: '#FFFBEB', text: '#78350F', border: '#FCD34D' }, // amber-50, amber-900, amber-300
  green: { background: '#ECFDF5', text: '#065F46', border: '#6EE7B7' }, // emerald-50, emerald-800, emerald-300
  unknown: { background: '#F1F5F9', text: '#334155', border: '#CBD5E1' }, // slate-100, slate-700, slate-300
} as const

/** Other colors the allergy screens use, copied from the web app's Tailwind classes. */
export const allergy = {
  /** Marked words in the ingredient list (yellow-200) */
  highlight: '#FEF08A',
  /** "No ingredient list" box (slate-50, slate-300, slate-800) */
  missingBackground: '#F8FAFC',
  missingBorder: '#CBD5E1',
  missingText: '#1E293B',
  /** "Check the label" notice (blue-50, blue-200, blue-900) */
  labelBackground: '#EFF6FF',
  labelBorder: '#BFDBFE',
  labelText: '#1E3A8A',
  /** Saved as safe (emerald-50 / emerald-800 badge, emerald-100 / emerald-900 pressed button) */
  safeSoft: '#ECFDF5',
  safeText: '#065F46',
  safeOn: '#D1FAE5',
  safeOnText: '#064E3B',
  /** Saved as avoid (red-50 / red-800 badge, red-100 / red-900 pressed button) */
  avoidSoft: '#FEF2F2',
  avoidText: '#991B1B',
  avoidOn: '#FEE2E2',
  avoidOnText: '#7F1D1D',
  /** A person's dot when they have no color (gray-500) */
  noColor: '#6B7280',
} as const

/** The colors a person in an allergy profile can pick. @pantry/core's PROFILE_COLORS reads these. */
export const profileColors = ['#3E7CB1', '#C2410C', '#7C3AED', '#0F766E', '#BE185D', '#4D7C0F', '#B45309', '#1D4ED8'] as const

/** All the colors the web app's Tailwind config adds, in the shape Tailwind wants. */
export const colors = { primary, category, freshness, location } as const

/**
 * Tailwind's gray scale. Matches web's usage: text-gray-500/700/900, bg-gray-50/100
 * and border-gray-200/300 are the most used gray classes in apps/web.
 */
export const neutral = {
  50: '#F9FAFB',
  100: '#F3F4F6',
  200: '#E5E7EB',
  300: '#D1D5DB',
  400: '#9CA3AF',
  500: '#6B7280',
  600: '#4B5563',
  700: '#374151',
  800: '#1F2937',
  900: '#111827',
  white: '#FFFFFF',
} as const

/** The web app's font stack. The web app loads Inter from Google Fonts in index.html. */
export const fontFamily = {
  sans: ['Inter', 'system-ui', 'sans-serif'],
}

/**
 * Corner radii in px. Matches web's usage: rounded-lg (cards, buttons, inputs) and
 * rounded-full (chips, pills, avatars) are the most used, then rounded-xl and rounded-2xl
 * (sheets, large cards).
 */
export const radii = {
  none: 0,
  sm: 2, // rounded-sm
  DEFAULT: 4, // rounded
  md: 6, // rounded-md
  lg: 8, // rounded-lg
  xl: 12, // rounded-xl
  '2xl': 16, // rounded-2xl
  full: 9999, // rounded-full
} as const

/**
 * Spacing in px, keyed by the Tailwind step (1 step = 4px). Matches web's usage:
 * steps 2, 3 and 4 (8, 12 and 16px) are by far the most used padding and gap values,
 * then 1, 6, 1.5 and 0.5.
 */
export const spacing = {
  0: 0,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const

/**
 * Font sizes and line heights in px. Matches web's usage: text-sm is the body size on
 * most screens, text-xs is for secondary lines and badges, text-base for inputs and
 * titles, text-lg and text-xl for page headings.
 */
export const fontSize = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 14, lineHeight: 20 },
  base: { fontSize: 16, lineHeight: 24 },
  lg: { fontSize: 18, lineHeight: 28 },
  xl: { fontSize: 20, lineHeight: 28 },
  '2xl': { fontSize: 24, lineHeight: 32 },
  '3xl': { fontSize: 30, lineHeight: 36 },
} as const

/** Font weights. Matches web's usage: font-medium is the most used, then font-semibold. */
export const fontWeight = {
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const
