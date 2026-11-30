// The bar on a Pantry summary tile.

import { StyleSheet, type ViewStyle } from 'react-native'
import { render, screen } from '@testing-library/react-native'
import { SummaryTile } from './SummaryTile'

test('sizes each bar part by its amount, leaves out empty parts and warns about nothing', async () => {
  await render(
    <SummaryTile
      label="Staples"
      value={15}
      bar={[
        { amount: 15, tone: 'green' },
        { amount: 0, tone: 'orange' },
        { amount: 6, tone: 'red' },
      ]}
    />
  )

  // Only the bar parts set `flex`
  const sizes = screen.container
    .queryAll(() => true)
    .map((node) => StyleSheet.flatten(node.props.style as ViewStyle)?.flex)
    .filter((flex) => flex !== undefined)
  expect(sizes).toEqual([15, 6])

  // In dev builds, Reanimated warns when an inline style reads a field named `value`
  expect(console.warn).not.toHaveBeenCalledWith(expect.stringContaining("shared value's .value"))
})
