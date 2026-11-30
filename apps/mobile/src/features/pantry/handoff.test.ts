import { describe, expect, it } from 'vitest'
import { leaveImage, leaveScan, takeImage, takeScan } from './handoff'

describe('handoff between Pantry screens', () => {
  it('hands a scan over once', () => {
    expect(takeScan()).toBeNull()
    leaveScan({ gtin: '00012345678905', name: 'Oat milk' })
    expect(takeScan()).toEqual({ gtin: '00012345678905', name: 'Oat milk' })
    expect(takeScan()).toBeNull()
  })

  it('keeps only the latest scan', () => {
    leaveScan({ gtin: '00000000000001' })
    leaveScan({ gtin: '00000000000002' })
    expect(takeScan()).toEqual({ gtin: '00000000000002' })
  })

  it('hands an image over once', () => {
    expect(takeImage()).toBeNull()
    leaveImage('receipt', 'abc123')
    expect(takeImage()).toEqual({ kind: 'receipt', base64: 'abc123' })
    expect(takeImage()).toBeNull()
  })

  it('keeps scans and images apart', () => {
    leaveScan({ gtin: '00000000000003' })
    leaveImage('photo', 'xyz')
    expect(takeImage()).toEqual({ kind: 'photo', base64: 'xyz' })
    expect(takeScan()).toEqual({ gtin: '00000000000003' })
  })
})
