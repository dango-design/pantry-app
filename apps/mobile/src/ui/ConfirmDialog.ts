// Asks a yes/no question with the system dialog (Alert) and resolves true when the person confirms.

import { Alert } from 'react-native'

export interface ConfirmOptions {
  title: string
  message?: string
  /** The confirm button's text. Name the action: "Delete", "Sign out". Default "OK". */
  confirmLabel?: string
  cancelLabel?: string
  /** Show the confirm button as destructive (red on iOS) */
  destructive?: boolean
}

/** Example: `if (await confirmDialog({ title: 'Delete milk?', confirmLabel: 'Delete', destructive: true })) remove()` */
export function confirmDialog({
  title,
  message,
  confirmLabel = 'OK',
  cancelLabel = 'Cancel',
  destructive = false,
}: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
        { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
      ],
      // Android: tapping outside the dialog or pressing back cancels
      { cancelable: true, onDismiss: () => resolve(false) }
    )
  })
}
