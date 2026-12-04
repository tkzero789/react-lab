"use client"

/* Stays of a trip. A row opens an editor below it, and each change saves at once. */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import { BedDoubleIcon, MapPinIcon, PlusIcon, Trash2Icon } from "lucide-react"
import React from "react"
import LocationField from "@/components/map/location-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import type { LocationValue } from "@/lib/places"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { MAX_NAME_LENGTH, MAX_STAYS } from "@/types/trip"
import DaysField from "./days-field"
import DeleteDialog from "../../components/delete-dialog"
import LinksField from "../../components/links-field"
import NameInput from "../../components/name-input"
import { formatStayDays } from "../lib/stays"
import type { Day, Stay, TripDetail } from "../types"

type StayPatch = Omit<FunctionArgs<typeof api.tripStays.update>, "id">

export default function StayList({ trip }: { trip: TripDetail }) {
  const stays = trip.stays
  const [openId, setOpenId] = React.useState<Id<"tripStays"> | null>(null)
  /* A new stay has only a name, so its location field takes focus */
  const [newId, setNewId] = React.useState<Id<"tripStays"> | null>(null)
  const [isAdding, setIsAdding] = React.useState(false)
  const addButtonRef = React.useRef<HTMLButtonElement>(null)

  /* The stops and other stays of this trip, so a known place is one click away */
  const recent = React.useMemo(() => {
    const seen = new Set<string>()
    const items: LocationValue[] = []
    for (const item of [
      ...trip.stays,
      ...trip.days.flatMap((day) => day.stops),
    ]) {
      if (!item.location || seen.has(item.location)) continue
      seen.add(item.location)
      items.push({
        location: item.location,
        coordinates: item.coordinates ?? null,
      })
    }
    return items.slice(0, 6)
  }, [trip.stays, trip.days])

  const { mutate: create } = useMutation({
    mutationFn: useConvexMutation(api.tripStays.create),
    onSuccess: (id: Id<"tripStays">) => {
      setOpenId(id)
      setNewId(id)
    },
    onError: (error) => toast.error(error.message),
  })

  return (
    <div className="flex flex-col gap-3">
      {stays.length === 0 && !isAdding ? (
        <p className="text-sm text-muted-foreground">
          Add where you sleep. Set each stay for the whole trip or for some
          days.
        </p>
      ) : null}

      {stays.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {stays.map((stay) => (
            <StayItem
              key={stay._id}
              stay={stay}
              days={trip.days}
              recent={recent}
              isOpen={stay._id === openId}
              isNew={stay._id === newId}
              onToggle={() => {
                setNewId(null)
                setOpenId(stay._id === openId ? null : stay._id)
              }}
            />
          ))}
        </ul>
      ) : null}

      {isAdding ? (
        <NameInput
          label="New stay"
          placeholder="Hotel, homestay, or hostel"
          maxLength={MAX_NAME_LENGTH}
          onSubmit={(name) => create({ tripId: trip._id, name })}
          onClose={() => {
            setIsAdding(false)
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) {
                addButtonRef.current?.focus()
              }
            })
          }}
        />
      ) : stays.length < MAX_STAYS ? (
        <Button
          ref={addButtonRef}
          variant="ghost"
          size="sm"
          onClick={() => setIsAdding(true)}
          className="self-start text-muted-foreground"
        >
          <PlusIcon data-icon="inline-start" />
          Add stay
        </Button>
      ) : null}
    </div>
  )
}

function StayItem({
  stay,
  days,
  recent,
  isOpen,
  isNew,
  onToggle,
}: {
  stay: Stay
  days: Day[]
  recent: LocationValue[]
  isOpen: boolean
  isNew: boolean
  onToggle: () => void
}) {
  const editorId = React.useId()

  return (
    <li
      className={cn(
        "rounded-md border",
        isOpen ? "border-border" : "border-transparent"
      )}
    >
      <div className="flex items-center gap-1 pr-1">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={isOpen ? editorId : undefined}
          onClick={onToggle}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-left text-sm outline-none hover:bg-button-ghost-hover focus-visible:ring-2 focus-visible:ring-ring active:bg-button-ghost-hover",
            isOpen && "font-medium"
          )}
        >
          <BedDoubleIcon
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <span className="min-w-0 flex-1 truncate">{stay.name}</span>
          {stay.coordinates ? (
            <MapPinIcon
              aria-label="On the map"
              className="size-3.5 shrink-0 text-trip-stay"
            />
          ) : null}
          <span className="shrink-0 text-xs text-muted-foreground">
            {formatStayDays(stay.dayIds, days)}
          </span>
        </button>
      </div>
      {isOpen ? (
        <StayEditor
          id={editorId}
          stay={stay}
          days={days}
          recent={recent}
          isNew={isNew}
        />
      ) : null}
    </li>
  )
}

function StayEditor({
  id,
  stay,
  days,
  recent,
  isNew,
}: {
  id: string
  stay: Stay
  days: Day[]
  recent: LocationValue[]
  isNew: boolean
}) {
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)

  const updateStay = useConvexMutation(api.tripStays.update)
  const {
    mutate: save,
    mutateAsync: saveAsync,
    isPending: isSaving,
    variables,
  } = useMutation({
    mutationFn: (patch: StayPatch) => updateStay({ id: stay._id, ...patch }),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.tripStays.remove),
    onSuccess: () => setIsDeleteOpen(false),
    onError: (error) => toast.error(error.message),
  })

  /* Show the new days at once. The live query catches up a moment later. */
  const dayIds =
    isSaving && variables?.dayIds !== undefined
      ? (variables.dayIds ?? undefined)
      : stay.dayIds

  const nameField = useCommitOnBlur(stay.name, (next) => {
    const name = next.trim()
    if (!name || name === stay.name) return false
    save({ name })
  })

  /* LocationField does not take autoFocus, so focus its button after the editor mounts */
  React.useEffect(() => {
    if (isNew) document.getElementById(`${id}-location`)?.focus()
  }, [isNew, id])

  const noteField = useCommitOnBlur(
    stay.note ?? "",
    (next) => {
      if (next.trim() === (stay.note ?? "")) return false
      save({ note: next })
    },
    { multiline: true }
  )

  return (
    <div id={id} className="flex flex-col gap-4 px-2 pt-1 pb-3">
      <Field id={`${id}-name`} label="Name">
        <Input
          id={`${id}-name`}
          maxLength={MAX_NAME_LENGTH}
          {...nameField}
          className="h-8"
        />
      </Field>

      <Field id={`${id}-location`} label="Location">
        <LocationField
          id={`${id}-location`}
          value={{
            location: stay.location ?? "",
            coordinates: stay.coordinates ?? null,
          }}
          recent={recent}
          placeholder="Pick the place on the map"
          onChange={(next) => save(next)}
        />
      </Field>

      <Field id={`${id}-days`} label="Days">
        <DaysField
          id={`${id}-days`}
          value={dayIds}
          days={days}
          onChange={(next) => save({ dayIds: next })}
        />
      </Field>

      <Field id={`${id}-note`} label="Note">
        <Textarea
          id={`${id}-note`}
          placeholder="Check-in time, booking code, or room"
          {...noteField}
          className="resize-none"
        />
      </Field>

      <Field id={`${id}-links`} label="Links">
        <LinksField
          id={`${id}-links`}
          links={stay.links}
          onChange={(links) => saveAsync({ links })}
        />
      </Field>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsDeleteOpen(true)}
        className="self-start"
      >
        <Trash2Icon data-icon="inline-start" />
        Delete stay
      </Button>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete this stay?"
        description={`“${stay.name}” will be deleted. You cannot undo this.`}
        isPending={isDeleting}
        onConfirm={() => remove({ id: stay._id })}
      />
    </div>
  )
}

function Field({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  )
}
