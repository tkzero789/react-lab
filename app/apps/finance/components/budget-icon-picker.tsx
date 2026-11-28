"use client"

/* Icon tile button and popover that choose the icon of a budget */

import React from "react"
import { SearchIcon } from "lucide-react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { BudgetIcon } from "@/types/finance"
import type { Tint } from "@/types/tint"
import { getBudgetIconEntry, searchBudgetIcons } from "../lib/budget-icons"

type Props = {
  id?: string
  icon: BudgetIcon
  color: Tint
  onIconChange: (icon: BudgetIcon) => void
}

export default function BudgetIconPicker({
  id,
  icon,
  color,
  onIconChange,
}: Props) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const matches = searchBudgetIcons(query)
  const { Icon, label } = getBudgetIconEntry(icon)

  function choose(next: BudgetIcon | undefined) {
    if (next) onIconChange(next)
    setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => !isOpen && setQuery("")}
    >
      <PopoverTrigger
        id={id}
        data-tint={color}
        aria-label={`Change icon, now ${label}`}
        className="flex size-8 shrink-0 pressable items-center justify-center rounded-md bg-tint-muted text-tint outline-none hover:bg-tint-muted-hover focus-visible:ring-3 focus-visible:ring-focus-ring active:bg-tint-muted-hover data-popup-open:bg-tint-muted-hover"
      >
        <Icon className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="start" className="p-2">
        <InputGroup>
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Search icons"
            aria-label="Search icons"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return
              e.preventDefault()
              choose(matches[0]?.key)
            }}
          />
        </InputGroup>
        {/* A fixed height keeps the popover still while the search filters the grid */}
        <div className="h-53">
          {matches.length > 0 ? (
            <ToggleGroup
              data-tint={color}
              spacing={1}
              value={[icon]}
              onValueChange={([next]) => choose(next as BudgetIcon | undefined)}
              aria-label="Icons"
              className="grid grid-cols-8"
            >
              {matches.map((item) => (
                <ToggleGroupItem
                  key={item.key}
                  value={item.key}
                  aria-label={item.label}
                  title={item.label}
                  className="size-8 px-0 aria-pressed:bg-tint-muted aria-pressed:text-tint"
                >
                  <item.Icon />
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No icons match.
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
