"use client"

/* Every budget with its spending, its limit, and the money left per day */

import React from "react"
import { PiggyBankIcon, TriangleAlertIcon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { MAX_BUDGETS } from "@/types/finance"
import {
  BUDGET_SORT_LABELS,
  getBudgetStats,
  getDaysLeft,
  getLimitTotals,
  sortStats,
  type BudgetSort,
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
import BudgetActions from "./budget-actions"
import BudgetIcon from "./budget-icon"
import BudgetProgress from "./budget-progress"

const SORT_ITEMS = (Object.keys(BUDGET_SORT_LABELS) as BudgetSort[]).map(
  (value) => ({ value, label: BUDGET_SORT_LABELS[value] })
)

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

type Props = {
  month: Date
  budgets: Budget[]
  transactions: Transaction[]
  onShowTransactions: (filter: BudgetFilter) => void
}

export default function BudgetsView({
  month,
  budgets,
  transactions,
  onShowTransactions,
}: Props) {
  const [sort, setSort] = React.useState<BudgetSort>("need")
  const { stats, unassigned } = getBudgetStats(budgets, transactions)
  const limits = getLimitTotals(stats)
  const unlimitedCents = stats
    .filter((stat) => stat.ratio === null)
    .reduce((sum, stat) => sum + stat.spentCents, 0)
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
          <AddBudget budgetCount={0} />
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-label="Budget totals"
        className="flex flex-wrap items-center gap-x-8 gap-y-4 rounded-md border p-4"
      >
        <div className="flex min-w-0 flex-[2_1_20rem] flex-col gap-2">
          {limits.count > 0 ? (
            <>
              <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
                <span className="text-2xl font-semibold">
                  {formatCents(limits.spentCents)}
                </span>
                <span className="text-sm text-muted-foreground">
                  spent of {formatCents(limits.limitCents)} in budgets with a
                  limit
                </span>
              </p>
              <BudgetProgress
                label="All budgets"
                spentCents={limits.spentCents}
                limitCents={limits.limitCents}
              />
              <p
                className={cn(
                  "text-xs text-muted-foreground tabular-nums",
                  limits.leftCents < 0 && "text-destructive"
                )}
              >
                {limits.leftCents < 0
                  ? `Over by ${formatCents(-limits.leftCents)}`
                  : `${formatCents(limits.leftCents)} left`}
                {daysLeft !== null && ` · ${plural(daysLeft, "day")} left`}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              No budget has a monthly limit. Edit a budget to set one.
            </p>
          )}
        </div>
        <dl className="flex flex-[1_1_12rem] gap-8">
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-muted-foreground">No limit</dt>
            <dd className="font-semibold tabular-nums">
              {formatCents(unlimitedCents)}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-muted-foreground">Unassigned</dt>
            <dd className="font-semibold tabular-nums">
              {formatCents(unassigned.cents)}
            </dd>
          </div>
        </dl>
      </section>

      <section aria-label="Budgets" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">All budgets</h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            {budgets.length}/{MAX_BUDGETS}
          </span>
          <div className="ml-auto flex items-center gap-2">
            <Select
              items={SORT_ITEMS}
              value={sort}
              onValueChange={(next) => next && setSort(next)}
            >
              <SelectTrigger size="sm" aria-label="Sort budgets">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {SORT_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <AddBudget budgetCount={budgets.length} />
          </div>
        </div>

        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {sortStats(stats, sort).map((stat) => (
            <li key={stat.budget._id} className="flex">
              <BudgetCard
                stat={stat}
                daysLeft={daysLeft}
                actions={
                  <BudgetActions budget={stat.budget} budgets={budgets} />
                }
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
      </section>
    </div>
  )
}

function BudgetCard({
  stat,
  daysLeft,
  actions,
  onShowTransactions,
}: {
  stat: BudgetStat
  daysLeft: number | null
  actions: React.ReactNode
  onShowTransactions: () => void
}) {
  const { budget, spentCents, expenseCount } = stat
  const limitCents = budget.monthlyLimitCents
  const leftCents = limitCents !== undefined ? limitCents - spentCents : 0
  const isOver = leftCents < 0

  function renderLeft() {
    if (limitCents === undefined) return "No limit"
    if (isOver) return `Over by ${formatCents(-leftCents)}`
    const left = `${formatCents(leftCents)} left`
    if (daysLeft === null) return left
    return `${left} · ${formatCents(Math.floor(leftCents / daysLeft))} a day`
  }

  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col gap-3 rounded-md border p-4",
        isOver && "border-destructive"
      )}
    >
      <div className="flex min-h-8 items-center gap-2">
        <BudgetIcon budget={budget} />
        <h3 className="truncate font-medium">{budget.name}</h3>
        {isOver && (
          <Badge variant="destructive" className="gap-1">
            <TriangleAlertIcon className="size-3" />
            Over budget
          </Badge>
        )}
        <div className="ml-auto">{actions}</div>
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
          label={budget.name}
          spentCents={spentCents}
          limitCents={limitCents}
        />
      )}

      <div className="mt-auto flex items-center justify-between gap-2">
        <span
          className={cn(
            "truncate text-xs tabular-nums",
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
          className="shrink-0 text-muted-foreground"
        >
          {plural(expenseCount, "expense")}
        </Button>
      </div>
    </div>
  )
}
