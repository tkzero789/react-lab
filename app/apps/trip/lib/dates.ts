/* Trip dates are local YYYY-MM-DD strings without a time zone */

import { format, isSameMonth, isSameYear, parseISO } from "date-fns"

export function toIsoDate(date: Date) {
  return format(date, "yyyy-MM-dd")
}

/* parseISO reads a date-only string as local midnight, which is what the calendar selects */
export function fromIsoDate(value: string) {
  return parseISO(value)
}

export function formatDay(value: string) {
  return format(parseISO(value), "EEE, MMM d")
}

export function formatLongDay(value: string) {
  return format(parseISO(value), "EEEE, MMMM d, yyyy")
}

export function formatRange(start: string | null, end: string | null) {
  if (!start || !end) return null
  const from = parseISO(start)
  const to = parseISO(end)
  if (start === end) return format(from, "MMM d, yyyy")
  if (isSameMonth(from, to)) {
    return `${format(from, "MMM d")} – ${format(to, "d, yyyy")}`
  }
  if (isSameYear(from, to)) {
    return `${format(from, "MMM d")} – ${format(to, "MMM d, yyyy")}`
  }
  return `${format(from, "MMM d, yyyy")} – ${format(to, "MMM d, yyyy")}`
}
