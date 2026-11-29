// The phone app's shared UI pieces. Screens import from '@/ui' (or '../src/ui').
// Only the app shell edits this folder; see apps/mobile/README.md.

export { colors, spacing, radii, fontSize, fontWeight, touchTarget, screenPadding, cardShadow } from './theme'
export { Text, type TextProps, type TextVariant, type TextTone } from './Text'
export { Icon, type IconName, type IconProps } from './Icon'
export { IconButton, type IconButtonProps } from './IconButton'
export { Button, type ButtonProps, type ButtonVariant } from './Button'
export { Card, type CardProps } from './Card'
export { ListRow, type ListRowProps } from './ListRow'
export { SectionHeader, type SectionHeaderProps } from './SectionHeader'
export { TextField, type TextFieldProps } from './TextField'
export { SearchField, type SearchFieldProps } from './SearchField'
export { Chip, type ChipProps } from './Chip'
export { Badge, type BadgeProps, type BadgeTone } from './Badge'
export { EmptyState, type EmptyStateProps } from './EmptyState'
export { Stepper, type StepperProps } from './Stepper'
export { BottomSheet, type BottomSheetProps } from './BottomSheet'
export { ActionSheet, type ActionSheetAction, type ActionSheetProps } from './ActionSheet'
export { SelectField, OptionSheet, type SelectFieldProps, type OptionSheetProps, type SelectOption } from './SelectField'
export { ChoiceChips, type ChoiceChipsProps } from './ChoiceChips'
export { DateField, type DateFieldProps, type QuickDate } from './DateField'
export { describeDay } from './describeDay'
export { Snackbar, type SnackbarProps } from './Snackbar'
export {
  showSnackbar,
  hideSnackbar,
  useSnackbarMessage,
  type SnackbarAction,
  type SnackbarMessage,
  type SnackbarOptions,
} from './snackbarStore'
export { KeyboardAvoider, type KeyboardAvoiderProps } from './KeyboardAvoider'
export { useLastValue } from './useLastValue'
export { confirmDialog, type ConfirmOptions } from './ConfirmDialog'
export { FAB, type FABProps } from './FAB'
export { Notice, type NoticeProps, type NoticeTone } from './Notice'
export { LoadingView, type LoadingViewProps } from './LoadingView'
export { SyncBanner } from './SyncBanner'
export { Screen, type ScreenProps } from './Screen'
export { useSyncRefresh } from './useSyncRefresh'
export { stackScreenOptions, tabRootOptions } from './navigation'
export { HeaderSettingsButton } from './HeaderSettingsButton'
