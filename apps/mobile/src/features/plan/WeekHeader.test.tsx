// What a screen reader is told when the plan shows another week.

import { render } from '@testing-library/react-native'
import { AccessibilityInfo, Platform } from 'react-native'
import { WeekSwitcher } from './WeekHeader'

// Tests run as iOS unless they change Platform.OS
const announceQueued = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')

beforeEach(() => {
  announceQueued.mockClear()
  announce.mockClear()
})

const thisWeek = { title: 'This week', range: 'Nov 30 – Dec 6' }
const nextWeek = { title: 'Next week', range: 'Dec 7 – 13' }
// Further off than next week, the title is the date range
const laterWeek = { title: 'Dec 14 – 20', range: 'Dec 14 – 20' }

function switcher(week: { title: string; range: string }) {
  return <WeekSwitcher {...week} isCurrentWeek={week === thisWeek} onPrevious={() => {}} onNext={() => {}} onThisWeek={() => {}} />
}

test('the week shown when the screen loads is not announced', async () => {
  await render(switcher(thisWeek))
  expect(announceQueued).not.toHaveBeenCalled()
  expect(announce).not.toHaveBeenCalled()
})

test('on iOS each change of week is announced once, behind any current speech', async () => {
  const { rerender } = await render(switcher(thisWeek))

  await rerender(switcher(nextWeek))
  await rerender(switcher(nextWeek))
  expect(announceQueued.mock.calls).toEqual([['Next week, Dec 7 – 13', { queue: true }]])

  // Going back to the first week is a change too
  await rerender(switcher(thisWeek))
  expect(announceQueued).toHaveBeenCalledTimes(2)
  expect(announceQueued).toHaveBeenLastCalledWith('This week, Nov 30 – Dec 6', { queue: true })
  expect(announce).not.toHaveBeenCalled()
})

test('on iOS a week named by its dates is not said twice', async () => {
  const { rerender } = await render(switcher(nextWeek))
  await rerender(switcher(laterWeek))
  expect(announceQueued.mock.calls).toEqual([['Dec 14 – 20', { queue: true }]])
})

test('on Android the app does not announce, so TalkBack reads the live region only once', async () => {
  const os = jest.replaceProperty(Platform, 'OS', 'android')
  try {
    const { rerender } = await render(switcher(thisWeek))
    await rerender(switcher(nextWeek))
    expect(announceQueued).not.toHaveBeenCalled()
    expect(announce).not.toHaveBeenCalled()
  } finally {
    os.restore()
  }
})
