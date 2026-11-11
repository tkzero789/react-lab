/* Spent amount against a planned budget, with a bar that turns red past the budget */

import { cn } from "@/lib/utils"
import { formatVnd } from "../lib/money"

type Props = {
  spent: number
  budget: number
  className?: string
}

export default function BudgetMeter({ spent, budget, className }: Props) {
  const isOver = spent > budget
  const ratio = budget > 0 ? Math.min(spent / budget, 1) : 1

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm tabular-nums">
        <span>
          {formatVnd(spent)}
          <span className="text-muted-foreground"> of {formatVnd(budget)}</span>
        </span>
        <span
          className={cn(
            "text-xs",
            isOver ? "font-medium text-destructive" : "text-muted-foreground"
          )}
        >
          {isOver
            ? `${formatVnd(spent - budget)} over`
            : `${formatVnd(budget - spent)} left`}
        </span>
      </p>
      <div
        role="meter"
        aria-label="Budget used"
        aria-valuemin={0}
        aria-valuemax={budget}
        aria-valuenow={spent}
        aria-valuetext={`${formatVnd(spent)} of ${formatVnd(budget)}`}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            isOver ? "bg-destructive" : "bg-trip-route"
          )}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  )
}
