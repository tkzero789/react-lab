"use client"

/* Menu that sets a stay for every day of the trip or for some of its days */

import { Id } from "@/convex/_generated/dataModel"
import { CalendarDaysIcon, ChevronDownIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDay } from "../lib/dates"
import { ALL_DAYS_LABEL, formatStayDays } from "../lib/stays"
import type { Day } from "../types"

type Props = {
  id: string
  /* Undefined means every day */
  value: Id<"tripDays">[] | undefined
  days: Day[]
  onChange: (dayIds: Id<"tripDays">[] | null) => void
}

export default function DaysField({ id, value, days, onChange }: Props) {
  const isAll = value === undefined

  /* A day that the user clears from "every day" leaves all the other days on */
  function toggle(dayId: Id<"tripDays">, checked: boolean) {
    const current = new Set(isAll ? days.map((day) => day._id) : value)
    if (checked) current.add(dayId)
    else current.delete(dayId)
    onChange(days.filter((day) => current.has(day._id)).map((day) => day._id))
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button id={id} variant="input" className="w-full" />}
      >
        <CalendarDaysIcon />
        <span className="truncate">{formatStayDays(value, days)}</span>
        <ChevronDownIcon className="ml-auto" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-80">
        <DropdownMenuCheckboxItem
          checked={isAll}
          onCheckedChange={(checked) => onChange(checked ? null : [])}
        >
          {ALL_DAYS_LABEL}
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        {days.length === 0 ? (
          <p className="px-1.5 py-1 text-xs text-muted-foreground">
            The trip has no days yet
          </p>
        ) : (
          days.map((day, index) => (
            <DropdownMenuCheckboxItem
              key={day._id}
              checked={isAll || value.includes(day._id)}
              onCheckedChange={(checked) => toggle(day._id, checked)}
            >
              <span className="w-12 shrink-0 text-muted-foreground">
                Day {index + 1}
              </span>
              {formatDay(day.date)}
            </DropdownMenuCheckboxItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
