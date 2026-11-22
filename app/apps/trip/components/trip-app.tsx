"use client"

/* Trip planner with the trips on the left, the itinerary in the middle, and the selected trip, day, or stop on the right */

import { Id } from "@/convex/_generated/dataModel"
import { useQuery } from "@tanstack/react-query"
import { MapIcon, MousePointerClickIcon, PlusIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"
import React from "react"
import SidePanel from "@/components/layout/side-panel"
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
import Loader from "@/components/ui/loader"
import { MIN_WIDTH, useMediaQuery } from "@/hooks/use-media-query"
import { tripQueries } from "@/lib/query-options"
import DayPanel from "./day-panel"
import StopPanel from "./stop-panel"
import TripItinerary, { type Selection } from "./trip-itinerary"
import TripMenu from "./trip-menu"
import TripNav from "./trip-nav"
import TripPanel from "./trip-panel"
import TripPresent from "./present/trip-present"
import type { Day, Stay, Stop, TripDetail, TripSummary } from "../types"

/* The trip and the selection are in the URL, so a refresh or a shared link opens the same place */
const TRIP_PARAM = "trip"
const SELECTED_PARAM = "sel"

const PRESENT_KEY = "p"

type Panel =
  | { kind: "trip"; trip: TripDetail }
  | { kind: "day"; day: Day; number: number; stays: Stay[] }
  | { kind: "stop"; stop: Stop; trip: TripDetail }

function encodeSelection(selection: Selection | null) {
  if (!selection) return null
  return selection.kind === "trip"
    ? "trip"
    : `${selection.kind}:${selection.id}`
}

function decodeSelection(value: string | null): Selection | null {
  if (value === "trip") return { kind: "trip" }
  const [kind, id] = value?.split(":") ?? []
  if (kind === "day" && id) return { kind, id: id as Id<"tripDays"> }
  if (kind === "stop" && id) return { kind, id: id as Id<"tripStops"> }
  return null
}

/* A selection that points to a deleted item resolves to null, so the panel closes */
function resolvePanel(
  trip: TripDetail | null | undefined,
  selection: Selection | null
): Panel | null {
  if (!trip || !selection) return null
  if (selection.kind === "trip") return { kind: "trip", trip }
  if (selection.kind === "day") {
    const index = trip.days.findIndex((day) => day._id === selection.id)
    return index === -1
      ? null
      : {
          kind: "day",
          day: trip.days[index],
          number: index + 1,
          stays: trip.stays,
        }
  }
  const stop = trip.days
    .flatMap((day) => day.stops)
    .find((item) => item._id === selection.id)
  return stop ? { kind: "stop", stop, trip } : null
}

/* A letter key must still type text and must not act behind an open dialog */
function ignoresShortcut(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
      target.closest('[role="dialog"], [role="alertdialog"]') !== null)
  )
}

/* The History API updates useSearchParams without a server round trip */
function setParams(changes: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search)
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value)
    else params.delete(key)
  }
  const next = params.toString()
  window.history.replaceState(
    null,
    "",
    next ? `?${next}` : window.location.pathname
  )
}

function focusRow(id: string) {
  document.querySelector<HTMLElement>(`[data-row-id="${id}"]`)?.focus()
}

/* Trips without days have no start date, so they go last. YYYY-MM-DD strings sort as dates. */
function sortByStartDate(items: TripSummary[]) {
  return [...items].sort((a, b) => {
    if (a.startDate === b.startDate) return a._creationTime - b._creationTime
    if (a.startDate === null) return 1
    if (b.startDate === null) return -1
    return a.startDate < b.startDate ? -1 : 1
  })
}

export default function TripApp() {
  const { data: trips = [], isPending: isTripsPending } = useQuery({
    ...tripQueries.list(),
    select: sortByStartDate,
  })
  const searchParams = useSearchParams()
  const isNavInline = useMediaQuery(MIN_WIDTH.md)
  const isDetailInline = useMediaQuery(MIN_WIDTH.xl)

  /* Without a trip in the URL, show the earliest trip */
  const tripId =
    (searchParams.get(TRIP_PARAM) as Id<"trips"> | null) ??
    trips[0]?._id ??
    null
  const { data: trip, isPending: isTripPending } = useQuery(
    tripQueries.get(tripId)
  )
  const selectedParam = searchParams.get(SELECTED_PARAM)
  const selection = React.useMemo(
    () => decodeSelection(selectedParam),
    [selectedParam]
  )
  /* lastPanel compares by reference. A new panel object on each render loops forever. */
  const panel = React.useMemo(
    () => resolvePanel(trip, selection),
    [trip, selection]
  )

  const [isNavOpen, setIsNavOpen] = React.useState(false)
  const [isCreating, setIsCreating] = React.useState(false)
  /* The slide to start on. Null keeps the presentation closed. */
  const [presentFrom, setPresentFrom] = React.useState<number | null>(null)

  /* A sheet must not open again when the window becomes narrow */
  if (isNavInline && isNavOpen) setIsNavOpen(false)

  /* A closing sheet stays on screen after the URL clears, so it keeps the last content */
  const [lastPanel, setLastPanel] = React.useState(panel)
  if (panel && panel !== lastPanel) setLastPanel(panel)
  const shownPanel = isDetailInline ? panel : (panel ?? lastPanel)

  function selectTrip(id: Id<"trips">) {
    setIsNavOpen(false)
    setIsCreating(false)
    setParams({ [TRIP_PARAM]: id, [SELECTED_PARAM]: null })
  }

  function select(next: Selection) {
    setParams({ [SELECTED_PARAM]: encodeSelection(next) })
  }

  function closePanel() {
    setParams({ [SELECTED_PARAM]: null })
  }

  /* A sheet covers the itinerary, so a new item opens in the panel only when the panel is a column */
  function handleAdded(next: Selection) {
    if (!isDetailInline || next.kind === "trip") return
    select(next)
    if (next.kind === "day") requestAnimationFrame(() => focusRow(next.id))
  }

  function startCreating() {
    setIsCreating(true)
    if (!isNavInline) setIsNavOpen(true)
  }

  /* Start on the selected day, so the user can present from where they are */
  function startPresent() {
    if (!trip || trip.days.length === 0) return
    const dayId =
      panel?.kind === "day"
        ? panel.day._id
        : panel?.kind === "stop"
          ? panel.stop.dayId
          : null
    const dayIndex = trip.days.findIndex((day) => day._id === dayId)
    setPresentFrom(dayIndex === -1 ? 0 : dayIndex + 1)
  }

  /* An Effect Event reads the latest trip, so the listener subscribes once */
  const onPresentKey = React.useEffectEvent(startPresent)

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== PRESENT_KEY ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented ||
        ignoresShortcut(event.target)
      ) {
        return
      }
      event.preventDefault()
      onPresentKey()
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  if (isTripsPending) return <Loader />

  function renderMiddle() {
    if (!tripId) {
      return (
        <Empty className="p-6 md:p-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MapIcon />
            </EmptyMedia>
            <EmptyTitle>Plan your first trip</EmptyTitle>
            <EmptyDescription>
              Add the days, the places to visit, how you travel, and what it
              costs. Then present it as a slideshow with a map.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={startCreating}>
              <PlusIcon data-icon="inline-start" />
              New trip
            </Button>
          </EmptyContent>
        </Empty>
      )
    }
    if (isTripPending) return <Loader />
    if (!trip) {
      return (
        <Empty className="p-6 md:p-8">
          <EmptyHeader>
            <EmptyTitle>Trip not found</EmptyTitle>
            <EmptyDescription>
              It was deleted, or the link is not correct.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )
    }
    return (
      <TripItinerary
        key={trip._id}
        trip={trip}
        selection={panel ? selection : null}
        selectOnArrow={isDetailInline}
        onSelect={select}
        onAdded={handleAdded}
        onPresent={startPresent}
      />
    )
  }

  function renderPanel() {
    if (shownPanel?.kind === "trip") {
      return (
        <TripPanel
          trip={shownPanel.trip}
          onClose={closePanel}
          onDeleted={() =>
            setParams({ [TRIP_PARAM]: null, [SELECTED_PARAM]: null })
          }
        />
      )
    }
    if (shownPanel?.kind === "day") {
      return (
        <DayPanel
          key={shownPanel.day._id}
          day={shownPanel.day}
          number={shownPanel.number}
          stays={shownPanel.stays}
          onClose={closePanel}
          onDeleted={closePanel}
        />
      )
    }
    if (shownPanel?.kind === "stop") {
      return (
        <StopPanel
          key={shownPanel.stop._id}
          stop={shownPanel.stop}
          trip={shownPanel.trip}
          onClose={closePanel}
          onDeleted={closePanel}
        />
      )
    }
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MousePointerClickIcon />
          </EmptyMedia>
          <EmptyTitle>Nothing selected</EmptyTitle>
          <EmptyDescription>
            Select a day or a stop to edit its details and links.
          </EmptyDescription>
        </EmptyHeader>
        {trip && trip.days.length > 0 ? (
          <EmptyContent>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              Press <Kbd>P</Kbd> to present the trip
            </p>
          </EmptyContent>
        ) : null}
      </Empty>
    )
  }

  return (
    <div className="grid flex-1 grid-cols-1 md:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(22rem,1fr)_minmax(22.5rem,28.75rem)]">
      <SidePanel
        side="left"
        label="Trips"
        inline={isNavInline}
        open={isNavOpen}
        onOpenChange={(open) => {
          setIsNavOpen(open)
          if (!open) setIsCreating(false)
        }}
      >
        <TripNav
          trips={trips}
          selectedId={tripId}
          onSelect={selectTrip}
          isCreating={isCreating}
          onCreatingChange={setIsCreating}
        />
      </SidePanel>

      <section aria-label="Itinerary" className="min-w-0">
        <TripMenu onOpen={() => setIsNavOpen(true)} />
        {renderMiddle()}
      </section>

      <SidePanel
        side="right"
        label="Details"
        inline={isDetailInline}
        open={panel !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) closePanel()
        }}
      >
        {renderPanel()}
      </SidePanel>

      {trip ? (
        <TripPresent
          trip={trip}
          startSlide={presentFrom}
          onClose={() => setPresentFrom(null)}
        />
      ) : null}
    </div>
  )
}
