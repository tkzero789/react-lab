/* Spending stats for each budget in one month */

import { getDaysInMonth, isSameMonth } from "date-fns"
import {
  getBudgetKey,
  isSpending,
  spendCents,
  UNASSIGNED,
  type Budget,
  type BudgetKey,
  type Transaction,
} from "./transactions"

export type BudgetStat = {
  budget: Budget
  spentCents: number
  expenseCount: number
  /* Spent divided by the limit, or null for a budget without a limit */
  ratio: number | null
}

export type BudgetSort = "need" | "spent" | "name"

export const BUDGET_SORT_LABELS: Record<BudgetSort, string> = {
  need: "Closest to limit",
  spent: "Most spent",
  name: "Name",
}

function getSpending(transactions: Transaction[]) {
  const spending = new Map<BudgetKey, { cents: number; count: number }>()
  for (const t of transactions) {
    if (!isSpending(t)) continue
    const key = getBudgetKey(t)
    const entry = spending.get(key) ?? { cents: 0, count: 0 }
    entry.cents += spendCents(t)
    if (t.type === "expense") entry.count += 1
    spending.set(key, entry)
  }
  return spending
}

export function getBudgetStats(budgets: Budget[], transactions: Transaction[]) {
  const spending = getSpending(transactions)
  const stats = budgets.map((budget): BudgetStat => {
    const { cents = 0, count = 0 } = spending.get(budget._id) ?? {}
    return {
      budget,
      spentCents: cents,
      expenseCount: count,
      ratio: budget.monthlyLimitCents ? cents / budget.monthlyLimitCents : null,
    }
  })
  const unassigned = spending.get(UNASSIGNED) ?? { cents: 0, count: 0 }
  return { stats, unassigned }
}

/* Budgets closest to their limit come first, because they need attention */
function compareNeed(a: BudgetStat, b: BudgetStat) {
  if (a.ratio !== null && b.ratio !== null) return b.ratio - a.ratio
  if (a.ratio !== null) return -1
  if (b.ratio !== null) return 1
  return b.spentCents - a.spentCents
}

export function sortStats(stats: BudgetStat[], sort: BudgetSort) {
  const sorted = [...stats]
  if (sort === "need") return sorted.sort(compareNeed)
  if (sort === "spent")
    return sorted.sort((a, b) => b.spentCents - a.spentCents)
  return sorted.sort((a, b) => a.budget.name.localeCompare(b.budget.name))
}

/* Totals for the budgets that have a limit. A budget without a limit cannot run out. */
export function getLimitTotals(stats: BudgetStat[]) {
  let limitCents = 0
  let spentCents = 0
  let count = 0
  for (const stat of stats) {
    if (!stat.budget.monthlyLimitCents) continue
    limitCents += stat.budget.monthlyLimitCents
    spentCents += stat.spentCents
    count += 1
  }
  return { limitCents, spentCents, leftCents: limitCents - spentCents, count }
}

/* Days left in the month, today included. Null for a past or future month. */
export function getDaysLeft(month: Date, today = new Date()) {
  if (!isSameMonth(month, today)) return null
  return getDaysInMonth(month) - today.getDate() + 1
}
