/* Finance views and the URL params that select the view and the month */

import { format, isValid, parse, startOfMonth } from "date-fns"
import {
  CreditCardIcon,
  LayoutDashboardIcon,
  PiggyBankIcon,
  ReceiptTextIcon,
} from "lucide-react"

export const VIEWS = [
  { id: "overview", label: "Overview", icon: LayoutDashboardIcon },
  { id: "transactions", label: "Transactions", icon: ReceiptTextIcon },
  { id: "budgets", label: "Budgets", icon: PiggyBankIcon },
  { id: "accounts", label: "Accounts", icon: CreditCardIcon },
] as const

export type View = (typeof VIEWS)[number]["id"]

export const DEFAULT_VIEW: View = "overview"

const MONTH_FORMAT = "yyyy-MM"

export function parseView(value: string | null): View {
  return VIEWS.find((view) => view.id === value)?.id ?? DEFAULT_VIEW
}

/* A missing or broken month param falls back to the current month */
export function parseMonth(value: string | null) {
  if (value) {
    const month = parse(value, MONTH_FORMAT, new Date())
    if (isValid(month)) return startOfMonth(month)
  }
  return startOfMonth(new Date())
}

export function formatMonth(month: Date) {
  return format(month, MONTH_FORMAT)
}

/* The History API updates useSearchParams without a server round trip */
export function setParams(changes: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search)
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value)
    else params.delete(key)
  }
  const next = params.toString()
  window.history.replaceState(
    null,
    "",
    next ? `?${next}` : window.location.pathname
  )
}
