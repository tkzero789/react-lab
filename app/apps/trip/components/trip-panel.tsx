"use client"

/* Side panel with the trip overview, travel to and from the trip, stays, food links, and the summary in tabs. Each change saves at once. */

import { api } from "@/convex/_generated/api"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import { CheckIcon, CopyIcon } from "lucide-react"
import React from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { MAX_FOOD_LINKS, MAX_SUMMARY_LENGTH } from "@/types/trip"
import BudgetMeter from "./budget-meter"
import DeleteDialog from "./delete-dialog"
import LinksField from "../../components/links-field"
import PanelHeader, { IconButton } from "./panel-header"
import StayList from "./stay-list"
import TripLegField from "./trip-leg-field"
import TripLegSummary from "./trip-leg-summary"
import { tripToMarkdown } from "../lib/export"
import { formatVnd, sumCosts } from "../lib/money"
import { useProvinceNames } from "../lib/provinces"
import type { TripDetail } from "../types"

type Props = {
  trip: TripDetail
  onClose: () => void
  onDeleted: () => void
}

export default function TripPanel({ trip, onClose, onDeleted }: Props) {
  const id = React.useId()
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)
  const [isCopied, setIsCopied] = React.useState(false)

  const { mutate: save, mutateAsync: saveAsync } = useMutation({
    mutationFn: useConvexMutation(api.trips.update),
    onError: (error) => toast.error(error.message),
  })
  const update = (patch: Omit<FunctionArgs<typeof api.trips.update>, "id">) =>
    save({ id: trip._id, ...patch })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.trips.remove),
    onSuccess: () => {
      setIsDeleteOpen(false)
      onDeleted()
    },
    onError: (error) => toast.error(error.message),
  })

  const noteField = useCommitOnBlur(
    trip.note ?? "",
    (next) => {
      if (next.trim() === (trip.note ?? "")) return false
      update({ note: next })
    },
    { multiline: true }
  )

  const summaryField = useCommitOnBlur(
    trip.summary ?? "",
    (next) => {
      if (next.trim() === (trip.summary ?? "")) return false
      update({ summary: next })
    },
    { multiline: true }
  )

  const stops = trip.days.flatMap((day) => day.stops)
  const spent = sumCosts(stops)
  const provinces = useProvinceNames(trip.days)
  /* A day without a budget has no plan to compare, so its costs stay out of the meter */
  const budgetDays = trip.days.filter((day) => day.budget !== undefined)
  const budget = budgetDays.reduce((sum, day) => sum + (day.budget ?? 0), 0)
  const budgetSpent = sumCosts(budgetDays.flatMap((day) => day.stops))

  /* The check icon confirms the copy in place, so the user does not need to read a toast */
  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [isCopied])

  async function copyTrip() {
    try {
      await navigator.clipboard.writeText(tripToMarkdown(trip, provinces))
      setIsCopied(true)
    } catch {
      toast.error("Could not copy the trip")
    }
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PanelHeader
        title="Trip details"
        actions={
          <IconButton
            label={isCopied ? "Copied" : "Copy the trip as Markdown"}
            onClick={copyTrip}
          >
            {isCopied ? <CheckIcon /> : <CopyIcon />}
          </IconButton>
        }
        deleteLabel="Delete trip"
        onDelete={() => setIsDeleteOpen(true)}
        onClose={onClose}
      />

      <Tabs defaultValue="overview" className="gap-6">
        <TabsList className="w-full">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="travel">Travel</TabsTrigger>
          <TabsTrigger value="stays">
            Stays
            <TabCount count={trip.stays.length} />
          </TabsTrigger>
          <TabsTrigger value="food">
            Food
            <TabCount count={trip.food.length} />
          </TabsTrigger>
          <TabsTrigger value="summary">Summary</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-6">
          <dl className="grid grid-cols-2 gap-2 text-center">
            <Stat label="Days" value={String(trip.days.length)} />
            <Stat label="Stops" value={String(stops.length)} />
            <Stat label="Spent" value={formatVnd(spent)} />
            <Stat
              label="Budget"
              value={budgetDays.length > 0 ? formatVnd(budget) : "Not set"}
            />
          </dl>

          {budgetDays.length > 0 ? (
            <div className="flex flex-col gap-2">
              <BudgetMeter spent={budgetSpent} budget={budget} />
              {budgetDays.length < trip.days.length ? (
                <p className="text-xs text-muted-foreground">
                  Only the{" "}
                  {budgetDays.length === 1
                    ? "day"
                    : `${budgetDays.length} days`}{" "}
                  with a budget count here
                </p>
              ) : null}
            </div>
          ) : null}

          {provinces.length > 0 ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm text-muted-foreground">
                {provinces.length === 1
                  ? "Province"
                  : `${provinces.length} provinces`}
              </h3>
              <p className="text-sm">{provinces.join(" · ")}</p>
            </div>
          ) : null}

          {trip.arrival || trip.departure ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm text-muted-foreground">Travel</h3>
              <div className="flex flex-col gap-3 text-sm">
                {trip.arrival ? (
                  <TripLegSummary kind="arrival" leg={trip.arrival} />
                ) : null}
                {trip.departure ? (
                  <TripLegSummary kind="departure" leg={trip.departure} />
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${id}-note`}
              className="text-sm text-muted-foreground"
            >
              Note
            </label>
            <Textarea
              id={`${id}-note`}
              placeholder="Who is going, what to pack, or anything else"
              {...noteField}
              className="min-h-24 resize-none"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor={`${id}-links`}
              className="text-sm text-muted-foreground"
            >
              Links
            </label>
            <LinksField
              id={`${id}-links`}
              links={trip.links}
              onChange={(links) => saveAsync({ id: trip._id, links })}
            />
          </div>
        </TabsContent>

        <TabsContent value="travel" className="flex flex-col gap-6">
          <TripLegField
            tripId={trip._id}
            kind="arrival"
            leg={trip.arrival}
            defaultDate={trip.days[0]?.date}
          />
          <TripLegField
            tripId={trip._id}
            kind="departure"
            leg={trip.departure}
            defaultDate={trip.days.at(-1)?.date}
          />
        </TabsContent>

        <TabsContent value="stays">
          <StayList trip={trip} />
        </TabsContent>

        <TabsContent value="food" className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Paste the places that you want to eat at, such as a map or a review
            link.
          </p>
          <LinksField
            id={`${id}-food`}
            links={trip.food}
            max={MAX_FOOD_LINKS}
            onChange={(food) => saveAsync({ id: trip._id, food })}
          />
        </TabsContent>

        <TabsContent value="summary" className="flex flex-col gap-3">
          <p
            id={`${id}-summary-hint`}
            className="text-sm text-muted-foreground"
          >
            Copy the trip, ask an LLM for a summary, and paste the answer here.
            Markdown works. Present mode shows it formatted.
          </p>
          <label htmlFor={`${id}-summary`} className="sr-only">
            Summary
          </label>
          <Textarea
            id={`${id}-summary`}
            aria-describedby={`${id}-summary-hint`}
            placeholder="## Highlights"
            maxLength={MAX_SUMMARY_LENGTH}
            {...summaryField}
            className="min-h-80 resize-none font-mono text-xs"
          />
        </TabsContent>
      </Tabs>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={`Delete ${trip.name}?`}
        description={
          trip.days.length > 0
            ? `Its ${trip.days.length === 1 ? "day" : `${trip.days.length} days`} and ${stops.length === 1 ? "stop" : `${stops.length} stops`} will be deleted. You cannot undo this.`
            : "This trip will be deleted. You cannot undo this."
        }
        isPending={isDeleting}
        onConfirm={() => remove({ id: trip._id })}
      />
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-md bg-muted px-2 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-medium tabular-nums">{value}</dd>
    </div>
  )
}

function TabCount({ count }: { count: number }) {
  if (count === 0) return null
  return <span className="text-xs font-normal tabular-nums">{count}</span>
}
