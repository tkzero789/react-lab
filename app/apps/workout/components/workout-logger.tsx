"use client"

import { cloneElement, useCallback, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Id } from "@/convex/_generated/dataModel"
import { api } from "@/convex/_generated/api"
import { useMutation, useQuery } from "convex/react"
import { toast } from "@/lib/toast"
import {
  format,
  parse,
  startOfWeek,
  endOfWeek,
  getDay,
  isWithinInterval,
} from "date-fns"
import { enUS } from "date-fns/locale"
import DayDetails from "./day-details"
import { WorkoutSets } from "./sets-form"
import {
  Calendar as BigCalendar,
  dateFnsLocalizer,
  Views,
  type Components,
  type DateCellWrapperProps,
  type Event,
  type EventProps,
  type ToolbarProps,
} from "react-big-calendar"
import "react-big-calendar/lib/css/react-big-calendar.css"

const locales = { "en-US": enUS }
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 1 }),
  getDay,
  locales,
})

type WorkoutEvent = Event & {
  logId: Id<"workoutLogs">
  exerciseId: Id<"exercises">
  dateStr: string
}

function CalendarNavigation({
  label,
  onNavigate,
}: ToolbarProps<WorkoutEvent, object>) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <span className="text-base font-semibold">{label}</span>
      <ButtonGroup>
        <Button
          variant="muted"
          size="icon-sm"
          onClick={() => onNavigate("PREV")}
          aria-label="Previous"
        >
          <ChevronLeft />
        </Button>
        <Button variant="muted" size="sm" onClick={() => onNavigate("TODAY")}>
          Today
        </Button>
        <Button
          variant="muted"
          size="icon-sm"
          onClick={() => onNavigate("NEXT")}
          aria-label="Next"
        >
          <ChevronRight />
        </Button>
      </ButtonGroup>
    </div>
  )
}

function WorkoutEventLabel({ event }: EventProps<WorkoutEvent>) {
  return (
    <div>
      <span className="hidden truncate text-xs lg:block dark:text-brand-foreground">
        {event.title}
      </span>
      <span className="read-only invisible truncate text-xs opacity-0 lg:hidden">
        Exercise item
      </span>
    </div>
  )
}

type Props = {
  selectedDate: Date
  onSelectedDateChange: (date: Date) => void
  dayDialogOpen: boolean
  onDayDialogOpenChange: (open: boolean) => void
}

export default function WorkoutLogger({
  selectedDate,
  onSelectedDateChange,
  dayDialogOpen,
  onDayDialogOpenChange,
}: Props) {
  const exercises = useQuery(api.exercises.list) ?? []
  const logs = useQuery(api.workoutLogs.list) ?? []
  const addWorkoutLog = useMutation(api.workoutLogs.add)
  const updateWorkoutLog = useMutation(api.workoutLogs.update)
  const removeWorkoutLog = useMutation(api.workoutLogs.remove)
  const copyWorkoutDay = useMutation(api.workoutLogs.copyDay)

  const dateStr = format(selectedDate, "yyyy-MM-dd")
  const dayLogs = logs.filter((l) => l.date === dateStr)

  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 })
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 1 })
  const weekLogs = logs.filter((l) => {
    const d = new Date(l.date + "T00:00:00")
    return isWithinInterval(d, { start: weekStart, end: weekEnd })
  })

  const dayTotalSets = dayLogs.reduce((sum, l) => sum + l.sets.length, 0)
  const weekTotalSets = weekLogs.reduce((sum, l) => sum + l.sets.length, 0)

  const events: WorkoutEvent[] = logs.map((l) => {
    const exercise = exercises.find((e) => e._id === l.exerciseId)
    const d = new Date(l.date + "T00:00:00")
    return {
      logId: l._id,
      exerciseId: l.exerciseId,
      dateStr: l.date,
      title: exercise?.name ?? "Unknown",
      start: d,
      end: d,
      allDay: true,
    }
  })

  function handleAdd(
    date: string,
    exerciseId: Id<"exercises">,
    sets: { reps: number; weight: number }[]
  ) {
    addWorkoutLog({ date, exerciseId, sets })
  }

  function handleUpdate(id: Id<"workoutLogs">, sets: WorkoutSets) {
    updateWorkoutLog({ id, sets })
  }

  function handleRemove(id: Id<"workoutLogs">) {
    removeWorkoutLog({ id })
  }

  async function handleCopyDay(fromDate: string, toDate: string) {
    try {
      await copyWorkoutDay({ fromDate, toDate })
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not copy workout"
      )
    }
  }

  const openDayDialog = useCallback(
    (date: Date) => {
      onSelectedDateChange(date)
      onDayDialogOpenChange(true)
    },
    [onSelectedDateChange, onDayDialogOpenChange]
  )

  /* Memoize so the calendar does not remount the day cells on each render */
  const components = useMemo<Components<WorkoutEvent, object>>(
    () => ({
      toolbar: CalendarNavigation,
      event: WorkoutEventLabel,
      /*
       * Use a plain click, not the selectable prop. The library selects a
       * slot on touch only after a long press, so a tap does nothing.
       */
      dateCellWrapper: ({ value, children }: DateCellWrapperProps) =>
        cloneElement(children, { onClick: () => openDayDialog(value) }),
    }),
    [openDayDialog]
  )

  return (
    <div className="flex flex-col gap-4 px-4">
      <div className="flex gap-2 text-center text-sm">
        <div className="flex-1 rounded-md border p-3">
          <p className="text-lg font-semibold">{dayTotalSets}</p>
          <p className="text-xs text-muted-foreground">
            Sets on {format(selectedDate, "MMM d")}
          </p>
        </div>
        <div className="flex-1 rounded-md border p-3">
          <p className="text-lg font-semibold">{weekTotalSets}</p>
          <p className="text-xs text-muted-foreground">Sets This Week</p>
        </div>
      </div>

      <BigCalendar<WorkoutEvent>
        localizer={localizer}
        events={events}
        defaultView={Views.MONTH}
        views={[Views.MONTH]}
        date={selectedDate}
        onNavigate={onSelectedDateChange}
        onSelectEvent={(event) => {
          const d = (event.start as Date) ?? new Date()
          openDayDialog(d)
        }}
        onDrillDown={(d) => openDayDialog(d)}
        popup
        style={{ height: 600 }}
        components={components}
      />

      <DayDetails
        open={dayDialogOpen}
        onOpenChange={onDayDialogOpenChange}
        date={selectedDate}
        logs={dayLogs}
        allLogs={logs}
        exercises={exercises}
        onAdd={handleAdd}
        onUpdate={handleUpdate}
        onRemove={handleRemove}
        onCopyDay={handleCopyDay}
      />
    </div>
  )
}
