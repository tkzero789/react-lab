/* Progress bar for spending against a budget limit. It turns red when the budget is over. */

import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

type Props = {
  label: string
  spentCents: number
  limitCents: number
}

export default function BudgetProgress({
  label,
  spentCents,
  limitCents,
}: Props) {
  const isOver = spentCents > limitCents

  return (
    <Progress
      value={Math.min(100, (spentCents / limitCents) * 100)}
      aria-label={`${label} spending`}
      className={cn(
        isOver && "**:data-[slot=progress-indicator]:bg-destructive"
      )}
    />
  )
}
