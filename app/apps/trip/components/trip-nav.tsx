"use client"

/* Left panel of the trip app with the user's trips and the new trip field */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { MapIcon, PlusIcon } from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { toast } from "@/lib/toast"
import { MAX_NAME_LENGTH, MAX_TRIPS } from "@/types/trip"
import NameInput from "../../components/name-input"
import { formatRange } from "../lib/dates"
import type { TripSummary } from "../types"

type Props = {
  trips: TripSummary[]
  selectedId: Id<"trips"> | null
  onSelect: (id: Id<"trips">) => void
  /* The middle panel can also start a new trip, so the parent owns this state */
  isCreating: boolean
  onCreatingChange: (isCreating: boolean) => void
}

export default function TripNav({
  trips,
  selectedId,
  onSelect,
  isCreating,
  onCreatingChange,
}: Props) {
  const newButtonRef = React.useRef<HTMLButtonElement>(null)

  const { mutate: createTrip } = useMutation({
    mutationFn: useConvexMutation(api.trips.create),
    onSuccess: (id: Id<"trips">) => onSelect(id),
    onError: (error) => toast.error(error.message),
  })

  return (
    <nav aria-label="Trips" className="flex flex-col gap-3 p-3">
      {isCreating ? (
        <NameInput
          label="New trip name"
          placeholder="Trip name"
          maxLength={MAX_NAME_LENGTH}
          onSubmit={(name) => createTrip({ name })}
          onClose={() => {
            onCreatingChange(false)
            /* Focus falls to the body when the input unmounts. Do not take it from a control the user clicked. */
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) {
                newButtonRef.current?.focus()
              }
            })
          }}
        />
      ) : (
        <Button
          ref={newButtonRef}
          variant="outline"
          disabled={trips.length >= MAX_TRIPS}
          onClick={() => onCreatingChange(true)}
          className="w-full justify-start"
        >
          <PlusIcon data-icon="inline-start" />
          New trip
        </Button>
      )}

      {trips.length > 0 ? (
        <ul className="flex flex-col gap-0.5">
          {trips.map((trip) => {
            const isActive = trip._id === selectedId
            const range = formatRange(trip.startDate, trip.endDate)
            return (
              <li key={trip._id}>
                <Button
                  variant={isActive ? "muted" : "ghost"}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onSelect(trip._id)}
                  className="h-auto w-full min-w-0 justify-start py-2 font-normal aria-[current=page]:font-medium"
                >
                  <MapIcon className="text-muted-foreground" />
                  <span className="flex min-w-0 flex-col items-start gap-0.5">
                    <span className="max-w-full truncate">{trip.name}</span>
                    <span className="max-w-full truncate text-xs font-normal text-muted-foreground">
                      {range ?? "No days yet"}
                    </span>
                  </span>
                </Button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="px-2 text-sm text-muted-foreground">
          Your trips show here.
        </p>
      )}
    </nav>
  )
}
