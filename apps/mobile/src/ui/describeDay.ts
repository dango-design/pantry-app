// Relative day words for a date, used by DateField and the screens that show dates.

import { differenceInCalendarDays, parseISO } from 'date-fns'

/** A yyyy-MM-dd date from today: "today", "tomorrow", "in 5 days", "yesterday", "3 days ago" */
export function describeDay(date: string): string {
  const days = differenceInCalendarDays(parseISO(date), new Date())
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  if (days === -1) return 'yesterday'
  if (days > 1) return `in ${days} days`
  return `${-days} days ago`
}
