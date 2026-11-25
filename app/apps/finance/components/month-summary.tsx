/* Income, spent, net, and the money left in budgets for the selected month */

import { cn } from "@/lib/utils"
import { getBudgetStats, getLimitTotals } from "../lib/budgets"
import { formatCents } from "../lib/money"
import {
  formatNet,
  getTotals,
  type Budget,
  type Transaction,
} from "../lib/transactions"

function Tile({
  label,
  value,
  detail,
  className,
}: {
  label: string
  value: string
  detail: string
  className?: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md border p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "truncate text-2xl font-semibold tabular-nums",
          className
        )}
      >
        {value}
      </p>
      <p className="truncate text-xs text-muted-foreground">{detail}</p>
    </div>
  )
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

type Props = {
  budgets: Budget[]
  transactions: Transaction[]
}

export default function MonthSummary({ budgets, transactions }: Props) {
  const { incomeCents, spentCents, netCents } = getTotals(transactions)
  const incomeCount = transactions.filter((t) => t.type === "income").length
  const expenseCount = transactions.filter((t) => t.type === "expense").length
  const limits = getLimitTotals(getBudgetStats(budgets, transactions).stats)

  return (
    <section
      aria-label="Month totals"
      className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4"
    >
      <Tile
        label="Income"
        value={formatCents(incomeCents)}
        detail={plural(incomeCount, "deposit")}
      />
      <Tile
        label="Spent"
        value={formatCents(spentCents)}
        detail={`${plural(expenseCount, "expense")}, net of refunds`}
      />
      <Tile
        label="Net"
        value={formatNet(netCents)}
        detail="Income minus spent"
        className={cn(
          netCents > 0 && "text-success",
          netCents < 0 && "text-destructive"
        )}
      />
      {limits.count > 0 ? (
        <Tile
          label={limits.leftCents < 0 ? "Over budget" : "Left in budgets"}
          value={formatCents(Math.abs(limits.leftCents))}
          detail={`of ${formatCents(limits.limitCents)} in ${plural(limits.count, "limit")}`}
          className={cn(limits.leftCents < 0 && "text-destructive")}
        />
      ) : (
        <Tile
          label="Left in budgets"
          value="No limits"
          detail="Set a monthly limit on a budget"
          className="text-muted-foreground"
        />
      )}
    </section>
  )
}
