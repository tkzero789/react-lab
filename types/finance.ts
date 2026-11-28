/* Finance limits that the Convex functions and the UI share */

export const MAX_BUDGETS = 20

export const MAX_ACCOUNTS = 20

export const MAX_NAME_LENGTH = 40

export const MAX_MERCHANT_LENGTH = 60

export const MAX_NOTE_LENGTH = 200

export const MAX_EXTERNAL_ID_LENGTH = 200

export const LAST4_PATTERN = /^\d{4}$/

/* Lucide icon names. Each name must exist in lucide-react and in lucide-react-native. */
export const BUDGET_ICONS = [
  "wallet",
  "shopping-cart",
  "utensils",
  "coffee",
  "pizza",
  "beer",
  "house",
  "zap",
  "droplet",
  "wifi",
  "smartphone",
  "tv",
  "repeat",
  "sofa",
  "wrench",
  "car",
  "fuel",
  "circle-parking",
  "bus",
  "bike",
  "plane",
  "tree-palm",
  "heart-pulse",
  "pill",
  "dumbbell",
  "scissors",
  "sparkles",
  "shirt",
  "shopping-bag",
  "gift",
  "baby",
  "paw-print",
  "graduation-cap",
  "book-open",
  "gamepad-2",
  "film",
  "headphones",
  "ticket",
  "laptop",
  "briefcase",
  "credit-card",
  "landmark",
  "receipt",
  "shield",
  "piggy-bank",
  "trending-up",
  "hand-heart",
  "tag",
] as const

export type BudgetIcon = (typeof BUDGET_ICONS)[number]

export const DEFAULT_BUDGET_ICON: BudgetIcon = "wallet"

export function isBudgetIcon(value: string): value is BudgetIcon {
  return (BUDGET_ICONS as readonly string[]).includes(value)
}
