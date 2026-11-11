/* Day rules for a stay and the day summary that its row shows */

import type { Id } from "@/convex/_generated/dataModel"
import type { Day, Stay } from "../types"

export const ALL_DAYS_LABEL = "Whole trip"

export function coversDay(stay: Stay, dayId: Id<"tripDays">) {
  return stay.dayIds === undefined || stay.dayIds.includes(dayId)
}

/* Join consecutive day numbers, so days 1, 2, 3, and 5 show as "Days 1–3, 5" */
export function formatStayDays(
  dayIds: Id<"tripDays">[] | undefined,
  days: Day[]
) {
  if (dayIds === undefined) return ALL_DAYS_LABEL
  const numbers = days.flatMap((day, index) =>
    dayIds.includes(day._id) ? [index + 1] : []
  )
  if (numbers.length === 0) return "No day"
  if (numbers.length === 1) return `Day ${numbers[0]}`

  const ranges: string[] = []
  let start = numbers[0]
  for (let i = 1; i <= numbers.length; i++) {
    if (numbers[i] === numbers[i - 1] + 1) continue
    const end = numbers[i - 1]
    ranges.push(start === end ? String(start) : `${start}–${end}`)
    start = numbers[i]
  }
  return `Days ${ranges.join(", ")}`
}
