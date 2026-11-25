"use client"

/* Transport, time, and links for the trip arrival or departure. Each change saves at once. */

import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import React from "react"
import { Input } from "@/components/ui/input"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { MAX_LEG_LINKS } from "@/types/trip"
import DatePicker from "../../components/date-picker"
import LinksField from "../../components/links-field"
import TransportField from "./transport-field"
import { fromIsoDate, toIsoDate } from "../lib/dates"
import type { TripLeg } from "../types"

type Kind = "arrival" | "departure"

type LegPatch = NonNullable<FunctionArgs<typeof api.trips.update>[Kind]>

const COPY: Record<Kind, { title: string; time: string }> = {
  arrival: { title: "Arrival", time: "Arrives at" },
  departure: { title: "Departure", time: "Leaves at" },
}

type Props = {
  tripId: Id<"trips">
  kind: Kind
  leg: TripLeg | undefined
  /* A YYYY-MM-DD trip day for the calendar to open on */
  defaultDate: string | undefined
}

export default function TripLegField({
  tripId,
  kind,
  leg,
  defaultDate,
}: Props) {
  const id = React.useId()
  const copy = COPY[kind]

  const updateTrip = useConvexMutation(api.trips.update)
  const {
    mutate: save,
    mutateAsync: saveAsync,
    isPending: isSaving,
    variables,
  } = useMutation({
    mutationFn: (patch: LegPatch) => updateTrip({ id: tripId, [kind]: patch }),
    onError: (error) => toast.error(error.message),
  })

  /* Show the new select values at once. The live query catches up a moment later. */
  const transport =
    isSaving && variables?.transport !== undefined
      ? (variables.transport ?? undefined)
      : leg?.transport
  const date =
    isSaving && variables?.date !== undefined
      ? (variables.date ?? undefined)
      : leg?.date

  const timeField = useCommitOnBlur(leg?.time ?? "", (next) => {
    if (next === (leg?.time ?? "")) return false
    save({ time: next || null })
  })

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3">
      <h3 id={`${id}-title`} className="text-sm font-medium">
        {copy.title}
      </h3>

      <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2">
        <dt className="pt-1.5 text-sm text-muted-foreground">
          <label htmlFor={`${id}-transport`}>By</label>
        </dt>
        <dd>
          <TransportField
            id={`${id}-transport`}
            value={transport}
            onChange={(next) => save({ transport: next })}
          />
        </dd>

        <dt className="pt-1.5 text-sm text-muted-foreground">
          <label htmlFor={`${id}-time`}>{copy.time}</label>
        </dt>
        <dd>
          <div className="flex gap-2">
            <DatePicker
              id={`${id}-time`}
              value={date ? fromIsoDate(date) : undefined}
              defaultMonth={defaultDate ? fromIsoDate(defaultDate) : undefined}
              onChange={(next) => {
                const value = toIsoDate(next)
                if (value !== date) save({ date: value })
              }}
              className="min-w-0 flex-1"
            />
            <Input
              type="time"
              aria-label={`${copy.time} time`}
              {...timeField}
              className="w-28 shrink-0"
            />
          </div>
        </dd>

        <dt className="pt-1.5 text-sm text-muted-foreground">
          <label htmlFor={`${id}-links`}>Links</label>
        </dt>
        <dd className="min-w-0">
          <LinksField
            id={`${id}-links`}
            links={leg?.links ?? []}
            max={MAX_LEG_LINKS}
            onChange={(links) => saveAsync({ links })}
          />
        </dd>
      </dl>
    </section>
  )
}
