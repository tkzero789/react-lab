"use client"

/* Slide content of the presentation: the trip overview with all trip details, and one slide for each day */

import {
  BanknoteIcon,
  BedDoubleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  MapPinIcon,
  MapPinOffIcon,
} from "lucide-react"
import { useReducedMotion } from "motion/react"
import React from "react"
import AttachmentField from "@/components/attachments/attachment-field"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Markdown } from "@/components/ui/markdown"
import { cn } from "@/lib/utils"
import BudgetMeter from "../budget-meter"
import { LinkList } from "../../../components/links-field"
import StopImage from "../stop-image"
import TripLegSummary from "../trip-leg-summary"
import { formatDay, formatLongDay, formatRange } from "../../lib/dates"
import { formatVnd, sumBudget, sumCosts } from "../../lib/money"
import { useProvinceNames } from "../../lib/provinces"
import { formatStayDays } from "../../lib/stays"
import { TRANSPORT_INFO } from "../../lib/transport"
import type { Day, SharedTrip, Stay, Stop } from "../../types"

export function OverviewSlide({
  trip,
  selectedStayId,
  onOpenDay,
  onSelectStay,
}: {
  trip: SharedTrip
  selectedStayId: Stay["_id"] | null
  onOpenDay: (index: number) => void
  onSelectStay: (id: Stay["_id"]) => void
}) {
  const stops = trip.days.flatMap((day) => day.stops)
  const total = sumCosts(stops)
  const budget = sumBudget(trip.days)
  const provinces = useProvinceNames(trip.days)
  const range = formatRange(
    trip.days[0]?.date ?? null,
    trip.days.at(-1)?.date ?? null
  )

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-8 py-8 md:py-12">
      <header className="flex flex-col gap-3">
        {range ? (
          <p className="text-sm font-medium text-muted-foreground">{range}</p>
        ) : null}
        <h2 className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
          {trip.name}
        </h2>
        <p className="text-muted-foreground">
          {[
            trip.days.length === 1 ? "1 day" : `${trip.days.length} days`,
            stops.length === 1 ? "1 stop" : `${stops.length} stops`,
            trip.stays.length === 1 ? "1 stay" : null,
            trip.stays.length > 1 ? `${trip.stays.length} stays` : null,
            total > 0 ? formatVnd(total) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <ProvinceList names={provinces} />
        {budget.dayCount > 0 ? (
          <BudgetMeter
            spent={budget.spent}
            budget={budget.budget}
            className="mt-1 max-w-sm"
          />
        ) : null}
      </header>

      {trip.note ? <Note text={trip.note} /> : null}
      <LinkList links={trip.links} />

      {/* Arrival and departure frame the days, so the list reads in trip order */}
      <Section title="Itinerary" inset>
        {trip.arrival ? (
          <TripLegSummary
            kind="arrival"
            leg={trip.arrival}
            variant="slide"
            className="px-3 py-2.5"
          />
        ) : null}
        <ol className="flex flex-col gap-1">
          {trip.days.map((day, index) => (
            <li key={day._id}>
              <button
                type="button"
                onClick={() => onOpenDay(index)}
                className="flex w-full pressable items-center gap-3 rounded-md px-3 py-2.5 text-left outline-none hover:bg-button-ghost-hover focus-visible:ring-2 focus-visible:ring-ring active:bg-button-ghost-hover"
              >
                <span className="w-14 shrink-0 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Day {index + 1}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">
                    {formatDay(day.date)}
                  </span>
                  <span className="truncate text-sm text-muted-foreground">
                    {day.stops.length > 0
                      ? day.stops.map((stop) => stop.name).join(" → ")
                      : "No stops"}
                  </span>
                </span>
                <ChevronRightIcon
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </button>
            </li>
          ))}
        </ol>
        {trip.departure ? (
          <TripLegSummary
            kind="departure"
            leg={trip.departure}
            variant="slide"
            className="px-3 py-2.5"
          />
        ) : null}
      </Section>

      {trip.stays.length > 0 ? (
        <Section title="Stays" inset>
          <StayRows
            stays={trip.stays}
            days={trip.days}
            selectedStayId={selectedStayId}
            onSelectStay={onSelectStay}
          />
        </Section>
      ) : null}

      {trip.food.length > 0 ? (
        <Section title="Food">
          <LinkList links={trip.food} />
        </Section>
      ) : null}
    </article>
  )
}

export function SummarySlide({ summary }: { summary: string }) {
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-4 py-8 md:py-10">
      <p className="text-sm font-medium text-muted-foreground">Summary</p>
      <Markdown className="text-base">{summary}</Markdown>
    </article>
  )
}

export function DaySlide({
  day,
  number,
  stays,
  selectedStopId,
  selectedStayId,
  onOpenStop,
  onSelectStay,
}: {
  day: Day
  number: number
  /* The stays that cover this day */
  stays: Stay[]
  /* The stop that the user clicked on the map */
  selectedStopId: Stop["_id"] | null
  selectedStayId: Stay["_id"] | null
  onOpenStop: (id: Stop["_id"]) => void
  onSelectStay: (id: Stay["_id"]) => void
}) {
  const reduceMotion = useReducedMotion()
  const total = sumCosts(day.stops)
  const days = React.useMemo(() => [day], [day])
  const provinces = useProvinceNames(days)

  React.useEffect(() => {
    if (!selectedStopId) return
    document
      .querySelector(`[data-slide-stop="${selectedStopId}"]`)
      ?.scrollIntoView({
        block: "nearest",
        behavior: reduceMotion ? "auto" : "smooth",
      })
  }, [selectedStopId, reduceMotion])

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6 py-8 md:py-10">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">
          Day {number}
        </p>
        <h2 className="text-2xl font-semibold tracking-tight text-balance md:text-3xl">
          {formatLongDay(day.date)}
        </h2>
        <ProvinceList names={provinces} />
        {day.budget !== undefined ? (
          <BudgetMeter
            spent={total}
            budget={day.budget}
            className="mt-1 max-w-sm"
          />
        ) : total > 0 ? (
          <p className="text-muted-foreground tabular-nums">
            {formatVnd(total)}
          </p>
        ) : null}
      </header>

      {day.note ? <Note text={day.note} /> : null}
      <LinkList links={day.links} />

      {day.stops.length > 0 ? (
        <ol className="flex flex-col">
          {day.stops.map((stop, index) => {
            const isLast = index === day.stops.length - 1
            const isSelected = stop._id === selectedStopId
            return (
              <li
                key={stop._id}
                data-slide-stop={stop._id}
                aria-current={isSelected ? "true" : undefined}
                className={cn("relative", !isLast && "pb-5")}
              >
                {/* The line runs from the center of the thumbnail to the next stop, like the route on the map */}
                {!isLast ? (
                  <span
                    aria-hidden
                    className="absolute top-18 bottom-0 left-9 w-px bg-border"
                  />
                ) : null}

                {/* Equal padding and negative margin, so the highlight does not move the content */}
                <div
                  className={cn(
                    "group/stop relative -mx-3 -my-2 flex pressable items-start gap-4 rounded-md px-3 py-2",
                    isSelected
                      ? "bg-muted"
                      : "hover:bg-button-ghost-hover active:bg-button-ghost-hover"
                  )}
                >
                  {/* The cover button must get the click, so the thumbnail does not take pointer events */}
                  <div className="pointer-events-none relative size-18 shrink-0">
                    <StopImage
                      file={stop.thumbnailFile}
                      sizes="72px"
                      className={cn(
                        "size-full rounded-md",
                        !stop.thumbnailFile?.url && "border"
                      )}
                    />
                    {/* The number links the stop to its pin on the map. The ring cuts it out of the thumbnail, so it matches the row color. */}
                    <span
                      className={cn(
                        "absolute -top-1.5 -left-1.5 flex size-6 items-center justify-center rounded-full text-xs font-medium tabular-nums ring-2",
                        stop.coordinates
                          ? "bg-trip-route text-trip-route-foreground"
                          : "border bg-muted text-muted-foreground",
                        isSelected
                          ? "ring-muted"
                          : "ring-popover group-hover/stop:ring-button-ghost-hover group-active/stop:ring-button-ghost-hover"
                      )}
                    >
                      {index + 1}
                    </span>
                  </div>

                  <div className="flex min-h-18 min-w-0 flex-1 flex-col justify-center gap-1">
                    <h3 className="font-medium">
                      {/* The button covers the card, so a click anywhere opens the stop. A button cannot hold the links, so it does not wrap the card. */}
                      <button
                        type="button"
                        data-stop-open
                        onClick={() => onOpenStop(stop._id)}
                        className="text-left outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                      >
                        {stop.name}
                      </button>
                    </h3>
                    {stop.location ? (
                      <p className="truncate text-sm text-muted-foreground">
                        {stop.location}
                      </p>
                    ) : (
                      <p className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPinOffIcon className="size-3.5" aria-hidden />
                        No location
                      </p>
                    )}
                    {stop.note ? <Note text={stop.note} small /> : null}
                    {/* Positioned after the cover button, so the links stay above it and get the click */}
                    <div className="relative empty:hidden">
                      <LinkList links={stop.links} />
                    </div>
                  </div>

                  <ChevronRightIcon
                    className="size-4 shrink-0 self-center text-muted-foreground"
                    aria-hidden
                  />
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="text-muted-foreground">No stops planned for this day.</p>
      )}

      {/* The stay ends the day, so it comes after the stops */}
      {stays.length > 0 ? (
        <Section title={stays.length === 1 ? "Stay" : "Stays"} className="mt-2">
          <div className="-mx-3">
            <StayRows
              stays={stays}
              selectedStayId={selectedStayId}
              onSelectStay={onSelectStay}
            />
          </div>
        </Section>
      ) : null}
    </article>
  )
}

export function StopDetail({
  stop,
  number,
  stopCount,
  dayNumber,
  onBack,
}: {
  stop: Stop
  number: number
  stopCount: number
  dayNumber: number
  onBack: () => void
}) {
  const transport = stop.transport ? TRANSPORT_INFO[stop.transport] : null

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6 py-6 md:py-8">
      <Button
        variant="ghost"
        size="sm"
        data-stop-back
        onClick={onBack}
        className="-ml-2.5 self-start"
      >
        <ChevronLeftIcon data-icon="inline-start" />
        Back to day {dayNumber}
      </Button>

      <StopImage
        file={stop.thumbnailFile}
        sizes="(min-width: 768px) 42rem, 100vw"
        iconClassName="size-7"
        className={cn(
          "aspect-video rounded-md",
          !stop.thumbnailFile?.url && "border"
        )}
      />

      <header className="flex flex-col gap-2.5">
        <p className="text-sm font-medium text-muted-foreground">
          Day {dayNumber} · Stop {number} of {stopCount}
        </p>
        <div className="flex items-start gap-3">
          {/* The same mark as the map pin, so the user can find the stop on the map */}
          <span
            aria-hidden
            className={cn(
              "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium tabular-nums",
              stop.coordinates
                ? "bg-trip-route text-trip-route-foreground"
                : "bg-muted text-muted-foreground ring-1 ring-border"
            )}
          >
            {number}
          </span>
          <h2 className="text-2xl font-semibold tracking-tight text-balance md:text-3xl">
            {stop.name}
          </h2>
        </div>
      </header>

      <div className="flex flex-col gap-3 border-b pb-5 text-base">
        <div className="flex items-center justify-between gap-4">
          {stop.location ? (
            <p className="flex min-w-0 items-center gap-2.5">
              <MapPinIcon
                className="size-4.5 shrink-0 text-muted-foreground"
                aria-hidden
              />
              <span className="min-w-0">{stop.location}</span>
            </p>
          ) : (
            <p className="flex items-center gap-2.5 text-muted-foreground">
              <MapPinOffIcon className="size-4.5 shrink-0" aria-hidden />
              No location
            </p>
          )}
          {stop.mapsUrl ? (
            <Button
              variant="outline"
              size="sm"
              nativeButton={false}
              render={
                <a href={stop.mapsUrl} target="_blank" rel="noreferrer" />
              }
            >
              Google Maps
              <ExternalLinkIcon data-icon="inline-end" />
            </Button>
          ) : null}
        </div>
        {transport ? (
          <p className="flex items-center gap-2.5">
            <transport.icon
              className="size-4.5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="sr-only">Transport: </span>
            <span>{transport.label}</span>
          </p>
        ) : null}
        {stop.cost ? (
          <p className="flex items-center gap-2.5">
            <BanknoteIcon
              className="size-4.5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="sr-only">Cost: </span>
            <span className="tabular-nums">{formatVnd(stop.cost)}</span>
          </p>
        ) : null}
      </div>

      {stop.note ? <Note text={stop.note} /> : null}
      <LinkList links={stop.links} />

      {stop.files.length > 0 ? (
        <AttachmentField
          files={stop.files}
          readOnly
          size="large"
          openInNewTab
        />
      ) : null}
    </article>
  )
}

function Section({
  title,
  inset = false,
  className,
  children,
}: {
  title: string
  /* Lines the title up with rows that have their own padding */
  inset?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={cn("flex flex-col gap-2", className)}>
      <h3
        className={cn(
          "text-sm font-medium text-muted-foreground",
          inset && "px-3"
        )}
      >
        {title}
      </h3>
      {children}
    </section>
  )
}

function StayRows({
  stays,
  days,
  selectedStayId,
  onSelectStay,
}: {
  stays: Stay[]
  /* Shows the days of each stay. A day slide leaves it out, because its stays all cover that day. */
  days?: Day[]
  selectedStayId: Stay["_id"] | null
  onSelectStay: (id: Stay["_id"]) => void
}) {
  return (
    <ul className="flex flex-col gap-1">
      {stays.map((stay) => {
        const isSelected = stay._id === selectedStayId
        /* Only a stay with a pin can show on the map */
        const canSelect = stay.coordinates !== undefined
        const details = [
          days ? formatStayDays(stay.dayIds, days) : null,
          stay.location,
        ].filter(Boolean)
        return (
          <li
            key={stay._id}
            aria-current={isSelected ? "true" : undefined}
            className={cn(
              "group/stay relative flex items-start gap-3 rounded-md px-3 py-2.5",
              canSelect && "pressable",
              isSelected
                ? "bg-muted"
                : canSelect &&
                    "hover:bg-button-ghost-hover active:bg-button-ghost-hover"
            )}
          >
            {/* The same mark as the stay pin, so the user can find the stay on the map */}
            <span
              aria-hidden
              className="flex size-6 shrink-0 items-center justify-center rounded-md bg-trip-stay text-trip-stay-foreground"
            >
              <BedDoubleIcon className="size-3.5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-medium">
                {canSelect ? (
                  /* The button covers the row, so a click anywhere shows the stay. A button cannot hold the links, so it does not wrap the row. */
                  <button
                    type="button"
                    aria-label={`Show ${stay.name} on the map`}
                    onClick={() => onSelectStay(stay._id)}
                    className="text-left outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring"
                  >
                    {stay.name}
                  </button>
                ) : (
                  stay.name
                )}
              </p>
              {details.length > 0 ? (
                <p className="truncate text-sm text-muted-foreground">
                  {details.join(" · ")}
                </p>
              ) : null}
              {stay.note ? <Note text={stay.note} small /> : null}
              {/* Positioned after the cover button, so the links stay above it and get the click */}
              <div className="relative empty:hidden">
                <LinkList links={stay.links} />
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

function ProvinceList({ names }: { names: string[] }) {
  if (names.length === 0) return null
  return (
    <ul aria-label="Provinces" className="flex flex-wrap gap-1.5">
      {names.map((name) => (
        <li key={name}>
          <Badge variant="muted">{name}</Badge>
        </li>
      ))}
    </ul>
  )
}

function Note({ text, small = false }: { text: string; small?: boolean }) {
  return (
    <p
      className={cn(
        "whitespace-pre-line text-muted-foreground",
        small ? "text-sm" : "text-base"
      )}
    >
      {text}
    </p>
  )
}
