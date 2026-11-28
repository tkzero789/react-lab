/* Budget icon on a tile in the budget color */

import { cn } from "@/lib/utils"
import { getBudgetIconEntry, getBudgetTint } from "../lib/budget-icons"
import type { Budget } from "../lib/transactions"

/* The icon gets its own size class, because a parent such as a toggle sizes any svg without one */
const SIZES = {
  sm: { tile: "size-5 rounded-xs", icon: "size-3" },
  default: { tile: "size-8 rounded-md", icon: "size-4" },
}

type Props = {
  budget: Pick<Budget, "icon" | "color">
  size?: keyof typeof SIZES
  className?: string
}

export default function BudgetIcon({
  budget,
  size = "default",
  className,
}: Props) {
  const { Icon } = getBudgetIconEntry(budget.icon)

  return (
    <span
      aria-hidden
      data-tint={getBudgetTint(budget.color)}
      className={cn(
        "flex shrink-0 items-center justify-center bg-tint-muted text-tint",
        SIZES[size].tile,
        className
      )}
    >
      <Icon className={SIZES[size].icon} />
    </span>
  )
}
