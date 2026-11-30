import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { describeDay } from './describeDay'

beforeEach(() => {
  vi.useFakeTimers()
  // Late in the day, so a mix-up between local time and UTC would show
  vi.setSystemTime(new Date(2026, 5, 15, 23, 30))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('describeDay', () => {
  it.each([
    ['2026-06-15', 'today'],
    ['2026-06-16', 'tomorrow'],
    ['2026-06-14', 'yesterday'],
    ['2026-06-20', 'in 5 days'],
    ['2026-06-12', '3 days ago'],
    ['2026-07-15', 'in 30 days'],
  ])('describes %s as "%s"', (date, expected) => {
    expect(describeDay(date)).toBe(expected)
  })
})
