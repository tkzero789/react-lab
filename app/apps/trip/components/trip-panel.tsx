"use client"

/* Side panel with the trip overview, stays, and food links in tabs. Each change saves at once. */

import { api } from "@/convex/_generated/api"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import React from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { MAX_FOOD_LINKS } from "@/types/trip"
import BudgetMeter from "./budget-meter"
import DeleteDialog from "./delete-dialog"
import LinksField from "./links-field"
import PanelHeader from "./panel-header"
import StayList from "./stay-list"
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

  const stops = trip.days.flatMap((day) => day.stops)
  const spent = sumCosts(stops)
  const provinces = useProvinceNames(trip.days)
  /* A day without a budget has no plan to compare, so its costs stay out of the meter */
  const budgetDays = trip.days.filter((day) => day.budget !== undefined)
  const budget = budgetDays.reduce((sum, day) => sum + (day.budget ?? 0), 0)
  const budgetSpent = sumCosts(budgetDays.flatMap((day) => day.stops))

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PanelHeader
        title="Trip details"
        deleteLabel="Delete trip"
        onDelete={() => setIsDeleteOpen(true)}
        onClose={onClose}
      />

      <Tabs defaultValue="overview" className="gap-6">
        <TabsList className="w-full">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="stays">
            Stays
            <TabCount count={trip.stays.length} />
          </TabsTrigger>
          <TabsTrigger value="food">
            Food
            <TabCount count={trip.food.length} />
          </TabsTrigger>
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
