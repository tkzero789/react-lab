"use client"

/* Full-screen slideshow of a trip: an overview slide, then one slide for each day in date order. The summary can cover the slides. */

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MapIcon,
  ScrollTextIcon,
} from "lucide-react"
import { MotionConfig } from "motion/react"
import dynamic from "next/dynamic"
import React from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Kbd } from "@/components/ui/kbd"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import StepTransition, {
  type Direction,
} from "../../../workout/components/step-transition"
import {
  DaySlide,
  OverviewSlide,
  StopDetail,
  SummarySlide,
} from "./present-slide"
import type { Stay, Stop, TripDetail } from "../../types"

/* The map library is large, so it loads only when the presentation opens */
const TripMap = dynamic(() => import("../trip-map"), {
  ssr: false,
  loading: () => <div className="h-full animate-pulse bg-muted" />,
})

/* The footer is as wide as the slide column. Past this count, the dots do not fit in it. */
const MAX_DOTS = 10

const MAP_KEY = "m"

const SUMMARY_KEY = "s"

type Props = {
  trip: TripDetail
  /* The slide to start on. Null closes the presentation. */
  startSlide: number | null
  onClose: () => void
}

export default function TripPresent({ trip, startSlide, onClose }: Props) {
  const [nav, setNav] = React.useState({
    slide: startSlide ?? 0,
    direction: 1 as Direction,
  })
  const [showMap, setShowMap] = React.useState(true)
  const [showSummary, setShowSummary] = React.useState(false)
  const [selectedStopId, setSelectedStopId] = React.useState<
    Stop["_id"] | null
  >(null)
  /* A map pin only highlights its stop. A click in the list opens the details, and then a map pin changes the stop in them. */
  const [isDetailOpen, setIsDetailOpen] = React.useState(false)
  const [selectedStayId, setSelectedStayId] = React.useState<
    Stay["_id"] | null
  >(null)

  /* Jump to the start slide each time the presentation opens */
  const [lastStart, setLastStart] = React.useState(startSlide)
  if (startSlide !== lastStart) {
    setLastStart(startSlide)
    if (startSlide !== null) setNav({ slide: startSlide, direction: 1 })
  }

  const slideCount = trip.days.length + 1
  /* A day can be deleted on the other client during the presentation */
  const slide = Math.min(nav.slide, slideCount - 1)
  const day = slide > 0 ? trip.days[slide - 1] : null
  /* Only a stop of the shown day can be selected, so a new slide drops the card */
  const selectedStop =
    day?.stops.find((stop) => stop._id === selectedStopId) ?? null
  const detailStop = isDetailOpen ? selectedStop : null
  /* A stay can be deleted on the other client while its card is open */
  const selectedStay =
    trip.stays.find((stay) => stay._id === selectedStayId) ?? null
  /* The summary can be deleted on the other client while it shows */
  const summary = showSummary ? trip.summary : undefined

  function goTo(next: number) {
    const target = Math.max(0, Math.min(next, slideCount - 1))
    if (target === slide) return
    setNav({ slide: target, direction: target > slide ? 1 : -1 })
    setSelectedStayId(null)
    setIsDetailOpen(false)
    setShowSummary(false)
  }

  /* A pin of another day opens the slide of that day. Open details stay open and show the new stop. */
  function selectStop(stopId: Stop["_id"]) {
    const dayIndex = trip.days.findIndex((item) =>
      item.stops.some((stop) => stop._id === stopId)
    )
    if (dayIndex === -1) return
    const target = dayIndex + 1
    if (target !== slide) {
      setNav({ slide: target, direction: target > slide ? 1 : -1 })
    } else if (detailStop && day) {
      const from = day.stops.indexOf(detailStop)
      const to = day.stops.findIndex((stop) => stop._id === stopId)
      setNav({ slide, direction: to < from ? -1 : 1 })
    }
    setSelectedStopId(stopId)
    setSelectedStayId(null)
    /* The user wants to see the stop, so its day slide must show */
    setShowSummary(false)
  }

  function selectStay(stayId: Stay["_id"] | null) {
    setSelectedStayId(stayId)
    if (stayId) clearStop()
  }

  function openStop(stopId: Stop["_id"]) {
    setSelectedStopId(stopId)
    setSelectedStayId(null)
    setIsDetailOpen(true)
    setNav({ slide, direction: 1 })
    /* The clicked button leaves the DOM, so focus moves to the details */
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>("[data-stop-back]")?.focus()
    )
  }

  function closeDetail() {
    if (!detailStop) return
    const stopId = detailStop._id
    setIsDetailOpen(false)
    setNav({ slide, direction: -1 })
    /* The day slide scrolls to the stop itself, so the focus must not scroll too */
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(
          `[data-slide-stop="${stopId}"] [data-stop-open]`
        )
        ?.focus({ preventScroll: true })
    )
  }

  function clearStop() {
    if (detailStop) setNav({ slide, direction: -1 })
    setSelectedStopId(null)
    setIsDetailOpen(false)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape" && summary) {
      e.stopPropagation()
      e.preventDefault()
      setShowSummary(false)
      return
    }
    if (e.key === "Escape" && (selectedStop || selectedStay)) {
      /* Escape must close the details or the card first, not the presentation */
      e.stopPropagation()
      e.preventDefault()
      if (detailStop) {
        closeDetail()
        return
      }
      setSelectedStopId(null)
      setSelectedStayId(null)
      return
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const target = e.target as HTMLElement
    /* Space and Enter keep their action on a focused button or link */
    const isControl = target.closest("button, a") !== null
    const key = e.key.toLowerCase()

    if (key === MAP_KEY) setShowMap((value) => !value)
    else if (key === SUMMARY_KEY && trip.summary) {
      setShowSummary((value) => !value)
    } else if (summary) return
    /* The summary hides the slides, so the slide keys do nothing under it. Space and the arrows scroll the summary instead. */
    else if (e.key === "ArrowRight" || e.key === "PageDown") goTo(slide + 1)
    else if (e.key === "ArrowLeft" || e.key === "PageUp") goTo(slide - 1)
    else if (e.key === " " && !isControl) goTo(slide + (e.shiftKey ? -1 : 1))
    else if (e.key === "Home") goTo(0)
    else if (e.key === "End") goTo(slideCount - 1)
    else return
    e.preventDefault()
  }

  const slideLabel = day ? `Day ${slide} of ${trip.days.length}` : "Overview"

  return (
    <Dialog
      open={startSlide !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      onOpenChangeComplete={(open) => {
        if (!open) setIsDetailOpen(false)
      }}
    >
      <DialogContent
        onKeyDown={handleKeyDown}
        className="h-dvh max-h-none w-dvw max-w-none rounded-none ring-0 md:max-h-none md:max-w-none"
      >
        <MotionConfig reducedMotion="user">
          <div
            className={cn(
              "grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]",
              showMap &&
                "grid-rows-[minmax(12rem,40dvh)_minmax(0,1fr)] lg:grid-cols-[minmax(0,3fr)_minmax(26rem,2fr)] lg:grid-rows-1"
            )}
          >
            {showMap ? (
              <div className="min-h-0 border-b lg:border-r lg:border-b-0">
                <TripMap
                  days={trip.days}
                  stays={trip.stays}
                  activeDayId={day?._id ?? null}
                  selectedStopId={selectedStop?._id ?? null}
                  onSelectStop={selectStop}
                  /* A stray click on the map must not close the details. Only Back and Escape close them. */
                  onClearStop={detailStop ? undefined : clearStop}
                  selectedStayId={selectedStay?._id ?? null}
                  onSelectStay={selectStay}
                />
              </div>
            ) : null}

            {/* The header and the footer belong to the slides, so the map takes the full height */}
            <div className="@container flex min-h-0 flex-col">
              <DialogHeader
                className="border-b"
                actions={
                  <>
                    {trip.summary ? (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <Button
                              variant={summary ? "muted" : "ghost"}
                              size="sm"
                              aria-pressed={Boolean(summary)}
                              aria-keyshortcuts="S"
                              onClick={() => setShowSummary((value) => !value)}
                            />
                          }
                        >
                          <ScrollTextIcon data-icon="inline-start" />
                          Summary
                        </TooltipTrigger>
                        <TooltipContent>
                          {summary ? "Hide the summary" : "Show the summary"}
                          <Kbd>S</Kbd>
                        </TooltipContent>
                      </Tooltip>
                    ) : null}
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            variant={showMap ? "muted" : "ghost"}
                            size="sm"
                            aria-pressed={showMap}
                            aria-keyshortcuts="M"
                            onClick={() => setShowMap((value) => !value)}
                          />
                        }
                      >
                        <MapIcon data-icon="inline-start" />
                        Map
                      </TooltipTrigger>
                      <TooltipContent>
                        {showMap ? "Hide the map" : "Show the map"}
                        <Kbd>M</Kbd>
                      </TooltipContent>
                    </Tooltip>
                  </>
                }
              >
                <DialogTitle className="truncate">{trip.name}</DialogTitle>
                <DialogDescription className="sr-only">
                  Use the arrow keys to move between the days. Select a stop to
                  see its details. Press M to show or hide the map.
                  {trip.summary
                    ? " Press S to show or hide the summary."
                    : null}
                </DialogDescription>
              </DialogHeader>

              <div aria-live="polite" className="min-h-0 flex-1">
                <StepTransition
                  stepKey={
                    summary
                      ? "summary"
                      : (detailStop?._id ?? day?._id ?? "overview")
                  }
                  direction={nav.direction}
                  fill
                >
                  <div className="md:px-4">
                    {summary ? (
                      <SummarySlide summary={summary} />
                    ) : day && detailStop ? (
                      <StopDetail
                        stop={detailStop}
                        number={day.stops.indexOf(detailStop) + 1}
                        stopCount={day.stops.length}
                        dayNumber={slide}
                        onBack={closeDetail}
                      />
                    ) : day ? (
                      <DaySlide
                        day={day}
                        number={slide}
                        selectedStopId={selectedStop?._id ?? null}
                        onOpenStop={openStop}
                      />
                    ) : (
                      <OverviewSlide
                        trip={trip}
                        onOpenDay={(index) => goTo(index + 1)}
                      />
                    )}
                  </div>
                </StepTransition>
              </div>

              {/* The summary is not a slide, so it has no slide controls */}
              {summary ? null : (
                <DialogFooter className="items-center justify-between border-t py-3">
                  <Button
                    variant="outline"
                    disabled={slide === 0}
                    onClick={() => goTo(slide - 1)}
                  >
                    <ChevronLeftIcon data-icon="inline-start" />
                    Back
                  </Button>

                  <div className="flex min-w-0 items-center gap-3">
                    {slideCount <= MAX_DOTS ? (
                      <ol className="hidden items-center @xl:flex">
                        {Array.from({ length: slideCount }, (_, index) => (
                          <li key={index}>
                            <button
                              type="button"
                              aria-label={
                                index === 0 ? "Overview" : `Day ${index}`
                              }
                              aria-current={
                                index === slide ? "step" : undefined
                              }
                              onClick={() => goTo(index)}
                              className="group/dot flex size-6 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <span
                                className={cn(
                                  "size-2 rounded-full transition-colors",
                                  index === slide
                                    ? "bg-foreground"
                                    : "bg-border group-hover/dot:bg-muted-foreground group-active/dot:bg-muted-foreground"
                                )}
                              />
                            </button>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                    <span className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                      {slideLabel}
                    </span>
                  </div>

                  <Button
                    variant={slide === slideCount - 1 ? "outline" : "default"}
                    disabled={slide === slideCount - 1}
                    onClick={() => goTo(slide + 1)}
                  >
                    Next
                    <ChevronRightIcon data-icon="inline-end" />
                  </Button>
                </DialogFooter>
              )}
            </div>
          </div>
        </MotionConfig>
      </DialogContent>
    </Dialog>
  )
}
