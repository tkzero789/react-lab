"use client"

/* VND cost input that saves on blur or Enter. It accepts shorthand such as 150k and 1.5m. */

import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { parseVnd, vndToText } from "../lib/money"

type Props = {
  id: string
  value: number | undefined
  onChange: (value: number | null) => void
}

export default function CostField({ id, value, onChange }: Props) {
  const field = useCommitOnBlur(
    value === undefined ? "" : vndToText(value),
    (text) => {
      const next = parseVnd(text)
      if (next === undefined) {
        toast.error("Enter an amount, such as 150000 or 150k")
        return false
      }
      if ((next ?? undefined) === value) return false
      onChange(next)
    }
  )

  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        inputMode="decimal"
        placeholder="0"
        {...field}
        className="tabular-nums"
      />
      <InputGroupAddon align="inline-end">₫</InputGroupAddon>
    </InputGroup>
  )
}
