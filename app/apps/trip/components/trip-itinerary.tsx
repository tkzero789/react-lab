"use client"

/* Middle panel of the trip app: the trip header and its days with their stops in visit order */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import {
  closestCorners,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { useMutation } from "@tanstack/react-query"
import {
  CalendarPlusIcon,
  GripVerticalIcon,
  InfoIcon,
  LinkIcon,
  MapIcon,
  MapPinOffIcon,
  PlusIcon,
  PresentationIcon,
} from "lucide-react"
import dynamic from "next/dynamic"
import React from "react"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Kbd } from "@/components/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { MAX_DAYS_PER_TRIP, MAX_STOPS_PER_DAY } from "@/types/trip"
import NameInput from "./name-input"
import { formatDay, formatRange, toIsoDate } from "../lib/dates"
import { formatCompactVnd, formatVnd, sumCosts } from "../lib/money"
import StopImage from "./stop-image"
import type { Day, Stay, Stop, TripDetail } from "../types"

/* The map library is large, so it loads only when the map shows */
const TripMap = dynamic(() => import("./trip-map"), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse bg-muted" />,
})

const SHOW_MAP_KEY = "trip:show-map"

/* Storage can throw in a private window or with blocked site data, so the map then shows by default */
function readShowMap() {
  try {
    return localStorage.getItem(SHOW_MAP_KEY) !== "false"
  } catch {
    return true
  }
}

function writeShowMap(value: boolean) {
  try {
    localStorage.setItem(SHOW_MAP_KEY, String(value))
  } catch {}
}

/* The stops of each day, in visit order */
type Layout = Record<Id<"tripDays">, Stop[]>

function layoutOf(days: Day[]): Layout {
  return Object.fromEntries(days.map((day) => [day._id, day.stops]))
}

/* A droppable ID is a day ID for the day container, or a stop ID for a stop */
function findDay(layout: Layout, id: UniqueIdentifier) {
  if (id in layout) return id as Id<"tripDays">
  return (Object.keys(layout) as Id<"tripDays">[]).find((dayId) =>
    layout[dayId].some((stop) => stop._id === id)
  )
}

export type Selection =
  | { kind: "trip" }
  | { kind: "day"; id: Id<"tripDays"> }
  | { kind: "stop"; id: Id<"tripStops"> }

type Props = {
  trip: TripDetail
  selection: Selection | null
  /* A sheet takes focus when it opens, so arrow keys select a row only when the panel is a column */
  selectOnArrow: boolean
  onSelect: (selection: Selection) => void
  /* The parent decides if the new item opens in the side panel */
  onAdded: (selection: Selection) => void
  onPresent: () => void
}

export default function TripItinerary({
  trip,
  selection,
  selectOnArrow,
  onSelect,
  onAdded,
  onPresent,
}: Props) {
  const id = React.useId()
  const [addingDayId, setAddingDayId] = React.useState<Id<"tripDays"> | null>(
    null
  )

  const { mutate: rename } = useMutation({
    mutationFn: useConvexMutation(api.trips.update),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: addDay, isPending: isAddingDay } = useMutation({
    mutationFn: useConvexMutation(api.tripDays.create),
    onSuccess: (dayId: Id<"tripDays">) => onAdded({ kind: "day", id: dayId }),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: addStop } = useMutation({
    mutationFn: useConvexMutation(api.tripStops.create),
    onSuccess: (stopId: Id<"tripStops">) =>
      onAdded({ kind: "stop", id: stopId }),
    onError: (error) => toast.error(error.message),
  })

  /* The map route and the other views must show the new order before the server replies */
  const { mutate: moveStop } = useMutation({
    mutationFn: useConvexMutation(api.tripStops.move).withOptimisticUpdate(
      (localStore, { id, dayId, index }) => {
        for (const { args, value } of localStore.getAllQueries(api.trips.get)) {
          const stop = value?.days
            .flatMap((day) => day.stops)
            .find((item) => item._id === id)
          if (!value || !stop) continue
          localStore.setQuery(api.trips.get, args, {
            ...value,
            days: value.days.map((day) => {
              if (day._id !== dayId && day._id !== stop.dayId) return day
              const stops = day.stops.filter((item) => item._id !== id)
              if (day._id === dayId) stops.splice(index, 0, { ...stop, dayId })
              return { ...day, stops }
            }),
          })
        }
      }
    ),
    onError: (error) => toast.error(error.message),
  })

  /* React Query shows the optimistic order one tick after the drop. dnd-kit resets the rows at once, so without this layout they snap back and then jump. New days from the query replace it. */
  const [draft, setDraftState] = React.useState<{
    base: Day[]
    layout: Layout
  } | null>(null)
  /* The drag handlers and the announcements run before the next render, so they read the draft from a ref */
  const draftRef = React.useRef(draft)
  const layout = draft && draft.base === trip.days ? draft.layout : null

  function setDraft(next: typeof draft) {
    draftRef.current = next
    setDraftState(next)
  }

  function currentLayout() {
    const current = draftRef.current
    return current && current.base === trip.days
      ? current.layout
      : layoutOf(trip.days)
  }

  /* A move to another day mounts the row in a new day section, so the focus goes back to the moved stop */
  const focusStopRef = React.useRef<Id<"tripStops"> | null>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const stopId = focusStopRef.current
    if (!stopId || document.activeElement !== document.body) return
    focusStopRef.current = null
    listRef.current
      ?.querySelector<HTMLElement>(`[data-row-id="${stopId}"]`)
      ?.focus()
  }, [trip.days])

  const sensors = useSensors(
    /* A short move starts the drag, so a click on the handle stays a click */
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const nameField = useCommitOnBlur(trip.name, (next) => {
    const name = next.trim()
    if (!name || name === trip.name) return false
    rename({ id: trip._id, name })
  })

  const [showMap, setShowMap] = React.useState(readShowMap)

  function toggleMap() {
    setShowMap(!showMap)
    writeShowMap(!showMap)
  }

  const stops = trip.days.flatMap((day) => day.stops)
  const selectedStop =
    selection?.kind === "stop"
      ? (stops.find((stop) => stop._id === selection.id) ?? null)
      : null
  const activeDayId =
    selection?.kind === "day" ? selection.id : (selectedStop?.dayId ?? null)

  /* A stay has no side panel, so its map card is local. A new selection closes it. */
  const [selectedStayId, setSelectedStayId] = React.useState<
    Stay["_id"] | null
  >(null)
  const selectionKey = `${activeDayId}:${selectedStop?._id}`
  const [lastSelectionKey, setLastSelectionKey] = React.useState(selectionKey)
  if (selectionKey !== lastSelectionKey) {
    setLastSelectionKey(selectionKey)
    setSelectedStayId(null)
  }

  const range = formatRange(
    trip.days[0]?.date ?? null,
    trip.days.at(-1)?.date ?? null
  )
  const total = sumCosts(stops)

  function nameOf(id: UniqueIdentifier) {
    return stops.find((stop) => stop._id === id)?.name ?? "Stop"
  }

  function placeOf(id: UniqueIdentifier) {
    const current = currentLayout()
    const dayId = findDay(current, id)
    if (!dayId) return "no day"
    const number = trip.days.findIndex((day) => day._id === dayId) + 1
    const dayStops = current[dayId]
    const index = dayStops.findIndex((stop) => stop._id === id)
    return index === -1
      ? `day ${number}`
      : `day ${number}, position ${index + 1} of ${dayStops.length}`
  }

  /* The default announcements read the Convex ID, so a screen reader hears the stop name and its day instead */
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `Picked up ${nameOf(active.id)} in ${placeOf(active.id)}.`,
    onDragOver: ({ active, over }) => {
      if (!over) return `${nameOf(active.id)} is not over a day.`
      const current = currentLayout()
      /* The drag-over handler moves the stop to the day under it, so a different day here is full */
      if (findDay(current, over.id) !== findDay(current, active.id)) {
        return `${placeOf(over.id)} is full.`
      }
      return `${nameOf(active.id)} is over ${placeOf(over.id)}.`
    },
    onDragEnd: ({ active }) =>
      `${nameOf(active.id)} dropped in ${placeOf(active.id)}.`,
    onDragCancel: ({ active }) =>
      `Move cancelled. ${nameOf(active.id)} is back in ${placeOf(active.id)}.`,
  }

  /* The stop goes into the day under it during the drag, so that day opens a gap for it */
  function handleDragOver({ active, over }: DragOverEvent) {
    if (!over) return
    const current = currentLayout()
    const fromDayId = findDay(current, active.id)
    const toDayId = findDay(current, over.id)
    if (!fromDayId || !toDayId || fromDayId === toDayId) return
    const target = current[toDayId]
    if (target.length >= MAX_STOPS_PER_DAY) return

    const stop = current[fromDayId].find((item) => item._id === active.id)
    if (!stop) return
    const overIndex = target.findIndex((item) => item._id === over.id)
    const translated = active.rect.current.translated
    const isBelow =
      translated !== null &&
      translated.top > over.rect.top + over.rect.height / 2
    /* Over the day container itself, the stop goes last */
    const index =
      overIndex === -1 ? target.length : overIndex + (isBelow ? 1 : 0)

    setDraft({
      base: trip.days,
      layout: {
        ...current,
        [fromDayId]: current[fromDayId].filter((item) => item !== stop),
        [toDayId]: target.toSpliced(index, 0, { ...stop, dayId: toDayId }),
      },
    })
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    const current = currentLayout()
    const dayId = findDay(current, active.id)
    if (!over || !dayId) {
      setDraft(null)
      return
    }
    const dayStops = current[dayId]
    const from = dayStops.findIndex((stop) => stop._id === active.id)
    const overIndex = dayStops.findIndex((stop) => stop._id === over.id)
    const index = overIndex === -1 ? from : overIndex
    const isSameDay =
      stops.find((stop) => stop._id === active.id)?.dayId === dayId
    if (isSameDay && index === from) {
      setDraft(null)
      return
    }

    setDraft({
      base: trip.days,
      layout: { ...current, [dayId]: arrayMove(dayStops, from, index) },
    })
    moveStop({ id: active.id as Id<"tripStops">, dayId, index })
  }

  function rowSelection(element: HTMLElement): Selection | null {
    const { rowKind, rowId } = element.dataset
    if (rowKind === "day") return { kind: "day", id: rowId as Id<"tripDays"> }
    if (rowKind === "stop")
      return { kind: "stop", id: rowId as Id<"tripStops"> }
    return null
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
    const target = e.target as HTMLElement
    if (!target.dataset.rowKind) return

    const direction = e.key === "ArrowDown" ? "down" : "up"

    /* Alt with an arrow moves the focused stop. At the edge of a day, it moves the stop to the next day. */
    if (e.altKey) {
      if (target.dataset.rowKind !== "stop") return
      e.preventDefault()
      const stopId = target.dataset.rowId as Id<"tripStops">
      const step = direction === "down" ? 1 : -1
      const dayIndex = trip.days.findIndex((day) =>
        day.stops.some((stop) => stop._id === stopId)
      )
      const day = trip.days[dayIndex]
      if (!day) return
      const index = day.stops.findIndex((stop) => stop._id === stopId) + step
      if (index >= 0 && index < day.stops.length) {
        moveStop({ id: stopId, dayId: day._id, index })
        return
      }

      const nextDay = trip.days[dayIndex + step]
      if (!nextDay) return
      if (nextDay.stops.length >= MAX_STOPS_PER_DAY) {
        toast.error(`A day can have up to ${MAX_STOPS_PER_DAY} stops`)
        return
      }
      focusStopRef.current = stopId
      moveStop({
        id: stopId,
        dayId: nextDay._id,
        index: step === 1 ? 0 : nextDay.stops.length,
      })
      return
    }

    const rows = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>("[data-row-kind]")
    )
    const next = rows[rows.indexOf(target) + (direction === "down" ? 1 : -1)]
    if (!next) return
    e.preventDefault()
    next.focus()
    const nextSelection = rowSelection(next)
    if (selectOnArrow && nextSelection) onSelect(nextSelection)
  }

  return (
    <div className="flex flex-col gap-6 p-4 pt-0 md:p-6">
      <header className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={`${id}-name`} className="sr-only">
            Trip name
          </label>
          <textarea
            id={`${id}-name`}
            rows={1}
            {...nameField}
            className="-mx-2.5 field-sizing-content w-[calc(100%+1.25rem)] resize-none rounded-md bg-transparent px-2.5 py-1 text-xl leading-snug font-semibold outline-none hover:bg-button-ghost-hover focus-visible:bg-input focus-visible:ring-1 focus-visible:ring-ring active:bg-button-ghost-hover"
          />
          <p className="text-sm text-muted-foreground">
            {[
              range,
              trip.days.length === 1 ? "1 day" : `${trip.days.length} days`,
              stops.length === 1 ? "1 stop" : `${stops.length} stops`,
              total > 0 ? formatVnd(total) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant={selection?.kind === "trip" ? "muted" : "ghost"}
                  size="icon"
                  aria-label="Trip details"
                  onClick={() => onSelect({ kind: "trip" })}
                />
              }
            >
              <InfoIcon />
            </TooltipTrigger>
            <TooltipContent>Trip details</TooltipContent>
          </Tooltip>
          {trip.days.length > 0 ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant={showMap ? "muted" : "ghost"}
                    size="icon"
                    aria-label="Map"
                    aria-pressed={showMap}
                    onClick={toggleMap}
                  />
                }
              >
                <MapIcon />
              </TooltipTrigger>
              <TooltipContent>
                {showMap ? "Hide the map" : "Show the map"}
              </TooltipContent>
            </Tooltip>
          ) : null}

          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  aria-keyshortcuts="P"
                  disabled={trip.days.length === 0}
                  onClick={onPresent}
                />
              }
            >
              <PresentationIcon data-icon="inline-start" />
              Present
            </TooltipTrigger>
            <TooltipContent>
              Present the trip
              <Kbd>P</Kbd>
            </TooltipContent>
          </Tooltip>
        </div>
      </header>

      {showMap && trip.days.length > 0 ? (
        <div className="h-72 overflow-hidden rounded-md border xl:h-80">
          <TripMap
            days={trip.days}
            stays={trip.stays}
            activeDayId={activeDayId}
            selectedStopId={selectedStop?._id ?? null}
            onSelectStop={(stopId) => {
              /* A click on the stop that is already selected does not change the selection */
              setSelectedStayId(null)
              onSelect({ kind: "stop", id: stopId })
            }}
            selectedStayId={selectedStayId}
            onSelectStay={setSelectedStayId}
            embedded
          />
        </div>
      ) : null}

      {trip.days.length === 0 ? (
        <Empty className="p-6 md:p-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarPlusIcon />
            </EmptyMedia>
            <EmptyTitle>No days yet</EmptyTitle>
            <EmptyDescription>
              Add the first day, and then add the places to visit.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              disabled={isAddingDay}
              onClick={() =>
                addDay({ tripId: trip._id, today: toIsoDate(new Date()) })
              }
            >
              <PlusIcon data-icon="inline-start" />
              Add first day
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div
          ref={listRef}
          onKeyDown={handleKeyDown}
          className="flex flex-col gap-6"
        >
          {/* A stable ID prevents a hydration mismatch in the dnd-kit ARIA attributes */}
          <DndContext
            id={`${id}-dnd`}
            sensors={sensors}
            collisionDetection={closestCorners}
            modifiers={[restrictToVerticalAxis]}
            accessibility={{ announcements }}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setDraft(null)}
          >
            {trip.days.map((day, index) => (
              <DaySection
                key={day._id}
                day={day}
                stops={layout?.[day._id] ?? day.stops}
                number={index + 1}
                canSort={trip.days.length > 1 || day.stops.length > 1}
                selection={selection}
                isAdding={addingDayId === day._id}
                onSelect={onSelect}
                onStartAdding={() => setAddingDayId(day._id)}
                onStopAdding={() => setAddingDayId(null)}
                onAddStop={(name) => addStop({ dayId: day._id, name })}
              />
            ))}
          </DndContext>

          {trip.days.length < MAX_DAYS_PER_TRIP ? (
            <Button
              variant="outline"
              disabled={isAddingDay}
              onClick={() =>
                addDay({ tripId: trip._id, today: toIsoDate(new Date()) })
              }
              className="self-start"
            >
              <CalendarPlusIcon data-icon="inline-start" />
              Add day
            </Button>
          ) : null}
        </div>
      )}
    </div>
  )
}

function DaySection({
  day,
  stops,
  number,
  canSort,
  selection,
  isAdding,
  onSelect,
  onStartAdding,
  onStopAdding,
  onAddStop,
}: {
  day: Day
  /* The stops can differ from the day stops during a drag */
  stops: Stop[]
  number: number
  canSort: boolean
  selection: Selection | null
  isAdding: boolean
  onSelect: (selection: Selection) => void
  onStartAdding: () => void
  onStopAdding: () => void
  onAddStop: (name: string) => void
}) {
  const isSelected = selection?.kind === "day" && selection.id === day._id
  const total = sumCosts(day.stops)
  const isOverBudget = day.budget !== undefined && total > day.budget
  const addButtonRef = React.useRef<HTMLButtonElement>(null)
  /* The whole section is a drop target, so a day without stops can take a stop too */
  const { setNodeRef } = useDroppable({ id: day._id })

  return (
    <section
      ref={setNodeRef}
      aria-label={`Day ${number}`}
      className="flex flex-col gap-1"
    >
      <button
        type="button"
        data-row-kind="day"
        data-row-id={day._id}
        aria-current={isSelected ? "true" : undefined}
        onClick={() => onSelect({ kind: "day", id: day._id })}
        className={cn(
          "flex min-w-0 items-baseline gap-2 rounded-md px-2 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isSelected
            ? "bg-muted"
            : "hover:bg-button-ghost-hover active:bg-button-ghost-hover"
        )}
      >
        <span className="shrink-0 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Day {number}
        </span>
        <span className="shrink-0 text-sm font-medium">
          {formatDay(day.date)}
        </span>
        {day.title ? (
          <span className="min-w-0 truncate text-sm text-muted-foreground">
            {day.title}
          </span>
        ) : null}
        {day.links.length > 0 ? (
          <LinkIcon
            aria-label={`${day.links.length} links`}
            className="size-3.5 shrink-0 self-center text-muted-foreground"
          />
        ) : null}
        <span
          className={cn(
            "ml-auto shrink-0 pl-2 text-xs tabular-nums",
            isOverBudget
              ? "font-medium text-destructive"
              : "text-muted-foreground"
          )}
        >
          {day.budget !== undefined
            ? `${formatCompactVnd(total)} / ${formatCompactVnd(day.budget)}`
            : total > 0
              ? formatVnd(total)
              : null}
          {isOverBudget ? <span className="sr-only"> over budget</span> : null}
        </span>
      </button>

      {stops.length > 0 ? (
        <SortableContext
          items={stops.map((stop) => stop._id)}
          strategy={verticalListSortingStrategy}
        >
          <ol className="flex flex-col gap-0.5">
            {stops.map((stop, index) => (
              <StopRow
                key={stop._id}
                stop={stop}
                number={index + 1}
                canSort={canSort}
                isSelected={
                  selection?.kind === "stop" && selection.id === stop._id
                }
                onSelect={() => onSelect({ kind: "stop", id: stop._id })}
              />
            ))}
          </ol>
        </SortableContext>
      ) : null}

      {isAdding ? (
        <div className="pl-12">
          <NameInput
            label={`New stop for day ${number}`}
            placeholder="Place, meal, or hotel"
            keepOpen
            onSubmit={onAddStop}
            onClose={() => {
              onStopAdding()
              requestAnimationFrame(() => {
                if (document.activeElement === document.body) {
                  addButtonRef.current?.focus()
                }
              })
            }}
          />
        </div>
      ) : day.stops.length < MAX_STOPS_PER_DAY ? (
        <Button
          ref={addButtonRef}
          variant="ghost"
          size="sm"
          onClick={onStartAdding}
          className="ml-12 self-start text-muted-foreground"
        >
          <PlusIcon data-icon="inline-start" />
          Add stop
        </Button>
      ) : null}
    </section>
  )
}

function StopRow({
  stop,
  number,
  canSort,
  isSelected,
  onSelect,
}: {
  stop: Stop
  number: number
  canSort: boolean
  isSelected: boolean
  onSelect: () => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: stop._id, disabled: !canSort })

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "group/stop relative flex items-center gap-1 rounded-md pr-1 transition-colors",
        isDragging
          ? "z-10 bg-muted shadow-md"
          : isSelected
            ? "bg-muted"
            : "hover:bg-button-ghost-hover active:bg-button-ghost-hover"
      )}
    >
      <button
        type="button"
        data-row-kind="stop"
        data-row-id={stop._id}
        aria-current={isSelected ? "true" : undefined}
        aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-1.5 pr-1.5 pl-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="relative size-10 shrink-0">
          <StopImage
            file={stop.thumbnailFile}
            sizes="40px"
            iconClassName="size-4"
            className={cn(
              "size-full rounded-sm",
              !stop.thumbnailFile?.url && "border"
            )}
          />
          {/* The number links the stop to its pin on the map. The ring cuts it out of the thumbnail, so it matches the row color. */}
          <span
            aria-hidden
            className={cn(
              "absolute -top-1.5 -left-1.5 flex size-5 items-center justify-center rounded-full text-xs font-medium tabular-nums ring-2 transition-colors",
              stop.coordinates
                ? "bg-trip-route text-trip-route-foreground"
                : "border bg-muted text-muted-foreground",
              isDragging || isSelected
                ? "ring-muted"
                : "ring-background group-hover/stop:ring-button-ghost-hover group-active/stop:ring-button-ghost-hover"
            )}
          >
            {number}
          </span>
        </span>

        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{stop.name}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {stop.location ? (
              <span className="truncate">{stop.location}</span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <MapPinOffIcon className="size-3.5" aria-hidden />
                No location
              </span>
            )}
            {stop.links.length > 0 ? (
              <LinkIcon
                aria-label={`${stop.links.length} links`}
                className="size-3.5 shrink-0"
              />
            ) : null}
          </span>
        </span>
      </button>

      {/* The handle sits at the end, so the stop names stay in line with the add stop button. Hover shows it, and keyboard focus shows it too. */}
      {canSort ? (
        <button
          ref={setActivatorNodeRef}
          type="button"
          aria-label={`Move ${stop.name}`}
          {...attributes}
          {...listeners}
          className={cn(
            "flex h-8 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded-xs text-muted-foreground opacity-0 transition-opacity outline-none group-focus-within/stop:opacity-100 group-hover/stop:opacity-100 focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing",
            isDragging && "opacity-100"
          )}
        >
          <GripVerticalIcon className="size-4" aria-hidden />
        </button>
      ) : null}
    </li>
  )
}
