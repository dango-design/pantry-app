import { describe, expect, it } from 'vitest'
import { capitalize, plural } from './text'

describe('plural', () => {
  it('adds an s for anything but one', () => {
    expect(plural(0, 'item')).toBe('0 items')
    expect(plural(1, 'item')).toBe('1 item')
    expect(plural(3, 'item')).toBe('3 items')
  })

  it('uses the plural it is given', () => {
    expect(plural(1, 'box', 'boxes')).toBe('1 box')
    expect(plural(2, 'box', 'boxes')).toBe('2 boxes')
  })
})

describe('capitalize', () => {
  it('upper-cases the first letter only', () => {
    expect(capitalize('today')).toBe('Today')
    expect(capitalize('in 3 days')).toBe('In 3 days')
  })

  it('leaves an empty string alone', () => {
    expect(capitalize('')).toBe('')
  })
})
