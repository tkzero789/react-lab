/* Grocery types, views, and the name and price rules that the panels share */

import type { Doc, Id } from "@/convex/_generated/dataModel"

export type Item = Doc<"groceryItems">
export type Group = Doc<"groceryGroups">

/* A view is every item, the items without a group, or one group */
export type View = "all" | "none" | Id<"groceryGroups">

export const DEFAULT_VIEW: View = "all"

/* A deleted group or a stale link falls back to every item */
export function parseView(value: string | null, groups: Group[]): View {
  if (value === "none") return "none"
  return groups.find((g) => g._id === value)?._id ?? DEFAULT_VIEW
}

export function isInView(item: Item, view: View) {
  if (view === "all") return true
  if (view === "none") return item.groupIds.length === 0
  return item.groupIds.includes(view)
}

/* The Android app and the server treat "Green Onion" and "greenonion" as the same name */
function normalizeName(name: string) {
  return name.replace(/\s+/g, "").toLowerCase()
}

export function hasDuplicateName(
  others: { _id: string; name: string }[],
  name: string,
  exceptId?: string
) {
  const normalized = normalizeName(name)
  return others.some(
    (other) =>
      other._id !== exceptId && normalizeName(other.name) === normalized
  )
}

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})

/* The server stores dollars, not cents */
export function formatPrice(dollars: number) {
  return currency.format(dollars)
}

/* An empty or invalid price is zero, the same as on the Android app */
export function parsePrice(text: string) {
  const value = Number(text)
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : 0
}

export function sumPrices(items: Item[]) {
  return items.reduce((sum, item) => sum + item.price, 0)
}

export function countItems(count: number) {
  return count === 1 ? "1 item" : `${count} items`
}
