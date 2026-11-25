/* Overview of one month with totals, spending pace, budgets near their limit, and recent transactions */

import type { ReactNode } from "react"
import { format, parseISO } from "date-fns"
import { TriangleAlertIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"
import { getAccountStats } from "../lib/accounts"
import { getBudgetStats, sortStats } from "../lib/budgets"
import { formatCents } from "../lib/money"
import {
  formatAccount,
  formatAmount,
  getAccountLabel,
  getAmountClass,
  getBudgetLabel,
  getTitle,
  type Account,
  type Budget,
  type Transaction,
} from "../lib/transactions"
import type { View } from "../lib/views"
import BudgetProgress from "./budget-progress"
import MonthSummary from "./month-summary"
import SpendingChart from "./spending-chart"

const ATTENTION_COUNT = 4
const RECENT_COUNT = 6
const ACCOUNT_COUNT = 5

type Props = {
  month: Date
  budgets: Budget[]
  accounts: Account[]
  transactions: Transaction[]
  lastMonthTransactions?: Transaction[]
  onSelectView: (view: View) => void
}

export default function Overview({
  month,
  budgets,
  accounts,
  transactions,
  lastMonthTransactions,
  onSelectView,
}: Props) {
  return (
    <div className="flex flex-col gap-6">
      <MonthSummary budgets={budgets} transactions={transactions} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SpendingChart
          month={month}
          transactions={transactions}
          lastMonthTransactions={lastMonthTransactions}
        />
        <AttentionBudgets
          budgets={budgets}
          transactions={transactions}
          onShowAll={() => onSelectView("budgets")}
        />
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <RecentTransactions
          budgets={budgets}
          accounts={accounts}
          transactions={transactions}
          onShowAll={() => onSelectView("transactions")}
        />
        <AccountBreakdown
          accounts={accounts}
          transactions={transactions}
          onShowAll={() => onSelectView("accounts")}
        />
      </div>
    </div>
  )
}

function SectionHeader({
  title,
  action,
}: {
  title: string
  action?: ReactNode
}) {
  return (
    <div className="flex min-h-7 items-center justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      {action}
    </div>
  )
}

function AttentionBudgets({
  budgets,
  transactions,
  onShowAll,
}: {
  budgets: Budget[]
  transactions: Transaction[]
  onShowAll: () => void
}) {
  const limited = sortStats(
    getBudgetStats(budgets, transactions).stats,
    "need"
  ).filter((stat) => stat.ratio !== null)
  const shown = limited.slice(0, ATTENTION_COUNT)

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-md border p-4">
      <SectionHeader
        title="Needs attention"
        action={
          <Button variant="ghost" size="sm" onClick={onShowAll}>
            All budgets
          </Button>
        }
      />
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Set a monthly limit on a budget to track it here.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {shown.map(({ budget, spentCents }) => {
            const limitCents = budget.monthlyLimitCents ?? 0
            const isOver = spentCents > limitCents
            return (
              <li key={budget._id} className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-sm">
                  <span className="truncate font-medium">{budget.name}</span>
                  {isOver && (
                    <Badge variant="destructive" className="gap-1">
                      <TriangleAlertIcon className="size-3" />
                      Over
                    </Badge>
                  )}
                  <span className="ml-auto shrink-0 text-muted-foreground tabular-nums">
                    {formatCents(spentCents)} of {formatCents(limitCents)}
                  </span>
                </div>
                <BudgetProgress
                  label={budget.name}
                  spentCents={spentCents}
                  limitCents={limitCents}
                />
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function RecentTransactions({
  budgets,
  accounts,
  transactions,
  onShowAll,
}: {
  budgets: Budget[]
  accounts: Account[]
  transactions: Transaction[]
  onShowAll: () => void
}) {
  const budgetNames = new Map(budgets.map((b) => [b._id, b.name]))
  const accountNames = new Map(accounts.map((a) => [a._id, formatAccount(a)]))
  const recent = transactions.slice(0, RECENT_COUNT)

  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-md border p-4">
      <SectionHeader
        title="Recent transactions"
        action={
          transactions.length > 0 && (
            <Button variant="ghost" size="sm" onClick={onShowAll}>
              View all {transactions.length}
            </Button>
          )
        }
      />
      {recent.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No transactions this month.
        </p>
      ) : (
        <ul className="flex flex-col divide-y">
          {recent.map((t) => {
            const budgetLabel = getBudgetLabel(t, budgetNames)
            const accountLabel = getAccountLabel(t, accountNames)
            return (
              <li key={t._id} className="flex items-center gap-3 py-2.5">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-sm font-medium">
                    {getTitle(t) ?? budgetLabel}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {format(parseISO(t.date), "MMM d")} · {budgetLabel}
                    {accountLabel && ` · ${accountLabel}`}
                  </span>
                </div>
                <span
                  className={cn(
                    "shrink-0 text-sm font-medium tabular-nums",
                    getAmountClass(t)
                  )}
                >
                  {formatAmount(t)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function AccountBreakdown({
  accounts,
  transactions,
  onShowAll,
}: {
  accounts: Account[]
  transactions: Transaction[]
  onShowAll: () => void
}) {
  const { stats, notShown } = getAccountStats(accounts, transactions)
  const rows = [
    ...stats.map(({ account, spentCents }) => ({
      key: account._id,
      label: formatAccount(account),
      spentCents,
    })),
    { key: "not-shown", label: "Not shown", spentCents: notShown.spentCents },
  ]
    .filter((row) => row.spentCents > 0)
    .sort((a, b) => b.spentCents - a.spentCents)
  const totalCents = rows.reduce((sum, row) => sum + row.spentCents, 0)
  const shown = rows.slice(0, ACCOUNT_COUNT)

  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-md border p-4">
      <SectionHeader
        title="Spend by account"
        action={
          <Button variant="ghost" size="sm" onClick={onShowAll}>
            All accounts
          </Button>
        }
      />
      {totalCents === 0 ? (
        <p className="text-sm text-muted-foreground">No spend this month.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {shown.map((row) => (
            <li key={row.key} className="flex flex-col gap-2">
              <div className="flex justify-between gap-2 text-sm">
                <span className="truncate font-medium">{row.label}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {formatCents(row.spentCents)}
                </span>
              </div>
              <Progress
                value={(row.spentCents / totalCents) * 100}
                aria-label={`${row.label} share`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
