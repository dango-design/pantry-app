import { useState } from 'react'

/**
 * The last value that was not null. A sheet opened with `value` keeps showing it while its closing
 * animation runs after the parent has set `value` back to null.
 */
export function useLastValue<T>(value: T | null | undefined): T | null {
  const [last, setLast] = useState<T | null>(value ?? null)
  if (value != null && value !== last) setLast(value)
  return value ?? last
}
