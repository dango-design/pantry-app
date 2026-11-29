// A menu of actions in a bottom sheet, for a row's ⋮ button, a long press or a header menu.
// Each row closes the sheet first and then runs its action, so a message or the next screen is
// not hidden under the closing sheet.
//
// `children` go above the rows, for a line of detail or a pair of buttons. Keep the sheet's
// content after the thing it is about goes away (pass it through useLastValue), so the sheet does
// not go blank while it slides closed.

import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { BottomSheet } from './BottomSheet'
import type { IconName } from './Icon'
import { ListRow } from './ListRow'
import { spacing } from './theme'

export interface ActionSheetAction {
  label: string
  onPress: () => void
  subtitle?: string
  icon?: IconName
  /** Red, for remove and delete */
  danger?: boolean
  disabled?: boolean
  /** Show a chevron, for an action that opens another screen. Default false. */
  chevron?: boolean
}

export interface ActionSheetProps {
  visible: boolean
  onClose: () => void
  title?: string
  actions: ActionSheetAction[]
  children?: ReactNode
}

export function ActionSheet({ visible, onClose, title, actions, children }: ActionSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {children}
      {/* The sheet body has side padding; the rows bring their own */}
      <View style={styles.list}>
        {actions.map((action, index) => (
          <ListRow
            key={action.label}
            title={action.label}
            subtitle={action.subtitle}
            icon={action.icon}
            danger={action.danger}
            disabled={action.disabled}
            divider={index > 0}
            chevron={action.chevron ?? false}
            onPress={() => {
              onClose()
              action.onPress()
            }}
          />
        ))}
      </View>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  list: { marginHorizontal: -spacing[4] },
})
