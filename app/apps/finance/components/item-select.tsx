"use client"

/* Select for a finance form field, with an optional icon on each item */

import type React from "react"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type SelectOption<Value extends string> = {
  value: Value
  label: string
  icon?: React.ReactNode
}

export default function ItemSelect<Value extends string>({
  label,
  items,
  value,
  onValueChange,
}: {
  label: string
  items: SelectOption<Value>[]
  value: Value
  onValueChange: (value: Value) => void
}) {
  return (
    <Select<Value>
      items={items}
      value={value}
      onValueChange={(next) => next && onValueChange(next)}
    >
      <SelectTrigger aria-label={label} className="w-full">
        <SelectValue>
          {(selected: Value) => {
            const item = items.find((i) => i.value === selected)
            return (
              <>
                {item?.icon}
                {item?.label}
              </>
            )
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.icon}
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}
