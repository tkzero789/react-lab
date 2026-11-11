"use client"

/* Searchable list of workout days to copy into the open day */

import { format, parseISO } from "date-fns"
import { Badge } from "@/components/ui/badge"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Doc, Id } from "@/convex/_generated/dataModel"
import { filterByKeywords, type Exercise } from "./exercise-picker"

type Log = Doc<"workoutLogs">

export type WorkoutDay = { date: string; logs: Log[] }

export function getWorkoutDays(logs: Log[], excludeDate: string) {
  const logsByDate = new Map<string, Log[]>()
  for (const log of logs) {
    if (log.date === excludeDate) continue
    const dayLogs = logsByDate.get(log.date)
    if (dayLogs) dayLogs.push(log)
    else logsByDate.set(log.date, [log])
  }
  /* ISO date strings sort in date order, so a string compare is safe */
  return Array.from(logsByDate, ([date, logs]): WorkoutDay => ({
    date,
    logs,
  })).sort((a, b) => b.date.localeCompare(a.date))
}

type Props = {
  days: WorkoutDay[]
  exerciseById: Map<Id<"exercises">, Exercise>
  loggedExerciseIds: Set<Id<"exercises">>
  onSelect: (date: string) => void
}

export default function CopyDayPicker({
  days,
  exerciseById,
  loggedExerciseIds,
  onSelect,
}: Props) {
  return (
    /* The step has a fixed height, so only the list scrolls */
    <Command filter={filterByKeywords} className="bg-transparent p-0">
      <div className="pb-2">
        <CommandInput autoFocus placeholder="Search days or exercises" />
      </div>
      <CommandList className="max-h-none min-h-0 flex-1">
        <CommandEmpty>No workout days found.</CommandEmpty>
        {days.map((day) => {
          const date = parseISO(day.date)
          const label = format(date, "EEE, MMM d, yyyy")
          const names = day.logs.map(
            (log) => exerciseById.get(log.exerciseId)?.name ?? "Unknown"
          )
          const isLogged = day.logs.every((log) =>
            loggedExerciseIds.has(log.exerciseId)
          )

          return (
            <CommandItem
              key={day.date}
              value={day.date}
              keywords={[label, format(date, "EEEE MMMM d"), ...names]}
              disabled={isLogged}
              onSelect={() => onSelect(day.date)}
              className="gap-3 py-2"
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{label}</span>
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {names.join(", ")}
                </span>
              </div>
              {isLogged ? (
                <Badge variant="secondary">Logged</Badge>
              ) : (
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {day.logs.length}{" "}
                  {day.logs.length === 1 ? "exercise" : "exercises"}
                </span>
              )}
            </CommandItem>
          )
        })}
      </CommandList>
    </Command>
  )
}
