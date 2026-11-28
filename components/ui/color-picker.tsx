"use client"

/* Swatch radio group that chooses one tint */

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import { CheckIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { TINTS, type Tint } from "@/types/tint"

const TINT_LABELS: Record<Tint, string> = {
  gray: "Gray",
  red: "Red",
  orange: "Orange",
  amber: "Amber",
  green: "Green",
  teal: "Teal",
  blue: "Blue",
  violet: "Violet",
  pink: "Pink",
}

type Props = Omit<
  RadioGroupPrimitive.Props<Tint>,
  "value" | "defaultValue" | "onValueChange"
> & {
  value: Tint
  onValueChange: (tint: Tint) => void
}

function ColorPicker({ value, onValueChange, className, ...props }: Props) {
  return (
    <RadioGroupPrimitive<Tint>
      data-slot="color-picker"
      value={value}
      onValueChange={onValueChange}
      className={cn("flex flex-wrap gap-2", className)}
      {...props}
    >
      {TINTS.map((tint) => (
        <RadioPrimitive.Root
          key={tint}
          value={tint}
          data-tint={tint}
          aria-label={TINT_LABELS[tint]}
          title={TINT_LABELS[tint]}
          className="flex size-7 pressable items-center justify-center rounded-full border border-tint bg-tint-muted text-tint outline-none hover:bg-tint-muted-hover focus-visible:ring-3 focus-visible:ring-focus-ring active:bg-tint-muted-hover disabled:pointer-events-none disabled:opacity-50"
        >
          <RadioPrimitive.Indicator>
            <CheckIcon className="size-4" strokeWidth={2.5} />
          </RadioPrimitive.Indicator>
        </RadioPrimitive.Root>
      ))}
    </RadioGroupPrimitive>
  )
}

export { ColorPicker, TINT_LABELS }
