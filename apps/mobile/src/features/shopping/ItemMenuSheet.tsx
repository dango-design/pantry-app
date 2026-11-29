// The menu for one list row (from its ⋮ button or a long press): edit details, move it in or out of the cart, or remove it.

import type { ShoppingListItem } from '@pantry/core'
import { ActionSheet } from '@/ui'

interface ItemMenuSheetProps {
  visible: boolean
  /** Kept after closing, so the sheet does not go blank while it slides away */
  item: ShoppingListItem | null
  onClose: () => void
  onEdit: (item: ShoppingListItem) => void
  onToggle: (item: ShoppingListItem) => void
  onRemove: (item: ShoppingListItem) => void
}

export function ItemMenuSheet({ visible, item, onClose, onEdit, onToggle, onRemove }: ItemMenuSheetProps) {
  const actions = item
    ? [
        {
          label: 'Edit details',
          subtitle: 'Name, quantity, notes, category, store',
          icon: 'create-outline' as const,
          chevron: true,
          onPress: () => onEdit(item),
        },
        {
          label: item.isChecked ? 'Take out of the cart' : 'Put in the cart',
          icon: item.isChecked ? ('arrow-undo-outline' as const) : ('cart-outline' as const),
          onPress: () => onToggle(item),
        },
        { label: 'Remove from list', icon: 'trash-outline' as const, danger: true, onPress: () => onRemove(item) },
      ]
    : []

  return <ActionSheet visible={visible && item !== null} onClose={onClose} title={item?.name} actions={actions} />
}
