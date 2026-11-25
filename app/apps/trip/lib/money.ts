/* Parse and format trip costs, which the app stores as whole VND */

const vnd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "VND",
})

const compactVnd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "VND",
  notation: "compact",
  maximumFractionDigits: 1,
})

const SUFFIX: Record<string, number> = { "": 1, k: 1_000, m: 1_000_000 }

export function formatVnd(value: number) {
  return vnd.format(value)
}

export function formatCompactVnd(value: number) {
  return compactVnd.format(value)
}

/* Plain digits for the input. The input then shows no currency sign to edit around. */
export function vndToText(value: number) {
  return value.toLocaleString("en-US")
}

/* Accept 150000, 150,000, 150.000, 150k, and 1.5m. Empty text is null, and text that is not an amount is undefined. */
export function parseVnd(text: string): number | null | undefined {
  const normalized = text.toLowerCase().replace(/\s|₫|đ|vnd/g, "")
  if (!normalized) return null

  const match = /^(\d+(?:[.,]\d+)*)([km]?)$/.exec(normalized)
  if (!match) return undefined
  const [, digits, suffix] = match

  /* With a suffix, a dot or comma is a decimal mark. Without one, it groups thousands. */
  const amount = suffix
    ? Number(digits.replace(",", "."))
    : Number(digits.replace(/[.,]/g, ""))
  if (!Number.isFinite(amount)) return undefined
  return Math.round(amount * SUFFIX[suffix])
}

export function sumCosts(items: { cost?: number }[]) {
  return items.reduce((total, item) => total + (item.cost ?? 0), 0)
}

/* A day without a budget has no plan to compare, so its costs stay out of the result */
export function sumBudget(
  days: { budget?: number; stops: { cost?: number }[] }[]
) {
  const budgetDays = days.filter((day) => day.budget !== undefined)
  return {
    dayCount: budgetDays.length,
    budget: budgetDays.reduce((total, day) => total + (day.budget ?? 0), 0),
    spent: sumCosts(budgetDays.flatMap((day) => day.stops)),
  }
}
