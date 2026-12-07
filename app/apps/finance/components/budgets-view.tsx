"use client"

/* Every budget with its spending, its limit, and the money left per day */

import { PiggyBankIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import type { Id } from "@/convex/_generated/dataModel"
import { cn } from "@/lib/utils"
import {
  getBudgetStats,
  getDaysLeft,
  sortByNeed,
  type BudgetStat,
} from "../lib/budgets"
import { formatCents } from "../lib/money"
import {
  UNASSIGNED,
  type Budget,
  type BudgetFilter,
  type Transaction,
} from "../lib/transactions"
import AddBudget from "./add-budget"
import BudgetIcon from "./budget-icon"
import BudgetProgress from "./budget-progress"

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

type Props = {
  month: Date
  budgets: Budget[]
  transactions: Transaction[]
  onShowTransactions: (filter: BudgetFilter) => void
  openId?: Id<"budgets">
  onOpen: (budget: Budget) => void
}

export default function BudgetsView({
  month,
  budgets,
  transactions,
  onShowTransactions,
  openId,
  onOpen,
}: Props) {
  const { stats, unassigned } = getBudgetStats(budgets, transactions)
  const daysLeft = getDaysLeft(month)

  if (budgets.length === 0) {
    return (
      <Empty className="rounded-md border p-6 md:p-8">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <PiggyBankIcon />
          </EmptyMedia>
          <EmptyTitle>No budgets yet</EmptyTitle>
          <EmptyDescription>
            Add a budget to track spending against a monthly limit.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <AddBudget budgetCount={0} variant="outline" />
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <ul
      aria-label="Budgets"
      className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3"
    >
      {sortByNeed(stats).map((stat) => (
        <li key={stat.budget._id} className="flex">
          <BudgetCard
            stat={stat}
            daysLeft={daysLeft}
            isOpen={stat.budget._id === openId}
            onOpen={() => onOpen(stat.budget)}
            onShowTransactions={() => onShowTransactions(stat.budget._id)}
          />
        </li>
      ))}
      {unassigned.count > 0 && (
        <li className="flex">
          <button
            type="button"
            onClick={() => onShowTransactions(UNASSIGNED)}
            className="flex flex-1 pressable flex-col justify-center gap-1 rounded-md border border-dashed p-4 text-left outline-none hover:bg-button-ghost-hover focus-visible:ring-3 focus-visible:ring-focus-ring active:bg-button-ghost-hover"
          >
            <span className="font-medium tabular-nums">
              Unassigned · {formatCents(unassigned.cents)}
            </span>
            <span className="text-sm text-muted-foreground">
              {plural(unassigned.count, "expense")} without a budget. Review
              them in Transactions.
            </span>
          </button>
        </li>
      )}
    </ul>
  )
}

function BudgetCard({
  stat,
  daysLeft,
  isOpen,
  onOpen,
  onShowTransactions,
}: {
  stat: BudgetStat
  daysLeft: number | null
  isOpen: boolean
  onOpen: () => void
  onShowTransactions: () => void
}) {
  const { budget, spentCents, expenseCount } = stat
  const limitCents = budget.monthlyLimitCents
  const leftCents = limitCents !== undefined ? limitCents - spentCents : 0
  const isOver = leftCents < 0

  function renderLeft() {
    if (limitCents === undefined) return null
    if (isOver) return `Over by ${formatCents(-leftCents)}`
    const left = `${formatCents(leftCents)} left`
    if (daysLeft === null) return left
    return `${left} · ${formatCents(Math.floor(leftCents / daysLeft))} a day`
  }

  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-1 pressable flex-col gap-3 rounded-md border p-4",
        isOpen
          ? "bg-muted"
          : "hover:bg-button-ghost-hover active:bg-button-ghost-hover"
      )}
    >
      <div className="flex min-h-8 items-center gap-2">
        <BudgetIcon budget={budget} />
        <h3 className="min-w-0 font-medium">
          {/* The button covers the card, so a click anywhere opens the budget and the card is one tab stop */}
          <button
            type="button"
            aria-current={isOpen ? "true" : undefined}
            onClick={onOpen}
            className="block max-w-full truncate text-left outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-focus-ring"
          >
            {budget.name}
          </button>
        </h3>
      </div>

      <p className="flex items-baseline gap-1 tabular-nums">
        <span className="text-lg font-semibold">{formatCents(spentCents)}</span>
        {limitCents !== undefined && (
          <span className="text-sm text-muted-foreground">
            of {formatCents(limitCents)}
          </span>
        )}
      </p>

      {limitCents !== undefined && (
        <BudgetProgress
          budget={budget}
          spentCents={spentCents}
          limitCents={limitCents}
        />
      )}

      <div className="mt-auto flex items-center justify-between gap-2">
        <span
          className={cn(
            "truncate text-xs font-medium tabular-nums",
            isOver ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {renderLeft()}
        </span>
        <Button
          variant="ghost"
          size="xs"
          onClick={onShowTransactions}
          disabled={expenseCount === 0}
          className="relative z-10 shrink-0 text-muted-foreground"
        >
          {plural(expenseCount, "expense")}
        </Button>
      </div>
    </div>
  )
}
