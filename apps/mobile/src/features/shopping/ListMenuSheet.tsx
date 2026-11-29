// The menu for the whole list (the ⋮ in the header): add the cart to the pantry, clear the cart, clear the list.

import { ActionSheet } from '@/ui'
import { itemCount } from './listActions'

interface ListMenuSheetProps {
  visible: boolean
  onClose: () => void
  cartCount: number
  listCount: number
  onPutAway: () => void
  onClearCart: () => void
  onClearList: () => void
}

export function ListMenuSheet({ visible, onClose, cartCount, listCount, onPutAway, onClearCart, onClearList }: ListMenuSheetProps) {
  return (
    <ActionSheet
      visible={visible}
      onClose={onClose}
      title="Shopping list"
      actions={[
        {
          label: 'Add to pantry',
          subtitle: cartCount > 0 ? `Put the ${itemCount(cartCount)} in the cart into the pantry` : 'Nothing in the cart yet',
          icon: 'archive-outline',
          chevron: true,
          disabled: cartCount === 0,
          onPress: onPutAway,
        },
        {
          label: 'Clear cart',
          subtitle:
            cartCount > 0
              ? `Take the ${itemCount(cartCount)} in the cart off the list, without adding them to the pantry`
              : 'Nothing in the cart yet',
          icon: 'cart-outline',
          disabled: cartCount === 0,
          onPress: onClearCart,
        },
        {
          label: 'Clear list',
          subtitle: `Remove all ${itemCount(listCount)}`,
          icon: 'trash-outline',
          danger: true,
          disabled: listCount === 0,
          onPress: onClearList,
        },
      ]}
    />
  )
}
