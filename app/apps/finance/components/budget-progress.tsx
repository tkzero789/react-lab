/* Progress bar for spending against a budget limit, in the budget color */

import { Progress } from "@/components/ui/progress"
import { getBudgetTint } from "../lib/budget-icons"
import type { Budget } from "../lib/transactions"

type Props = {
  budget: Pick<Budget, "name" | "color">
  spentCents: number
  limitCents: number
}

export default function BudgetProgress({
  budget,
  spentCents,
  limitCents,
}: Props) {
  return (
    <Progress
      value={Math.min(100, (spentCents / limitCents) * 100)}
      aria-label={`${budget.name} spending`}
      data-tint={getBudgetTint(budget.color)}
      className="**:data-[slot=progress-indicator]:bg-tint"
    />
  )
}
