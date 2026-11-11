"use client"

/* Side panel that edits one trip day. Each change saves at once. */

import { api } from "@/convex/_generated/api"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import React from "react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { MAX_NAME_LENGTH } from "@/types/trip"
import DatePicker from "../../components/date-picker"
import BudgetMeter from "./budget-meter"
import CostField from "./cost-field"
import DeleteDialog from "./delete-dialog"
import LinksField, { LinkList } from "./links-field"
import PanelHeader from "./panel-header"
import { formatDay, fromIsoDate, toIsoDate } from "../lib/dates"
import { formatVnd, sumCosts } from "../lib/money"
import { coversDay } from "../lib/stays"
import type { Day, Stay } from "../types"

type DayPatch = Omit<FunctionArgs<typeof api.tripDays.update>, "id">

type Props = {
  day: Day
  /* Position in the trip, from 1 */
  number: number
  stays: Stay[]
  onClose: () => void
  onDeleted: () => void
}

export default function DayPanel({
  day,
  number,
  stays,
  onClose,
  onDeleted,
}: Props) {
  const id = React.useId()
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)

  const updateDay = useConvexMutation(api.tripDays.update)
  const {
    mutate: save,
    mutateAsync: saveAsync,
    isPending: isSaving,
    variables,
  } = useMutation({
    mutationFn: (patch: DayPatch) => updateDay({ id: day._id, ...patch }),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.tripDays.remove),
    onSuccess: () => {
      setIsDeleteOpen(false)
      onDeleted()
    },
    onError: (error) => toast.error(error.message),
  })

  const spent = sumCosts(day.stops)
  const dayStays = stays.filter((stay) => coversDay(stay, day._id))

  /* Show the new date at once. The live query catches up a moment later. */
  const date = isSaving && variables?.date ? variables.date : day.date

  const titleField = useCommitOnBlur(day.title ?? "", (next) => {
    if (next.trim() === (day.title ?? "")) return false
    save({ title: next })
  })

  const noteField = useCommitOnBlur(
    day.note ?? "",
    (next) => {
      if (next.trim() === (day.note ?? "")) return false
      save({ note: next })
    },
    { multiline: true }
  )

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PanelHeader
        title={`Day ${number} · ${formatDay(date)}`}
        deleteLabel="Delete day"
        onDelete={() => setIsDeleteOpen(true)}
        onClose={onClose}
      />

      <dl className="grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-x-4 gap-y-6">
        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-date`}>Date</label>
        </dt>
        <dd>
          <DatePicker
            id={`${id}-date`}
            value={fromIsoDate(date)}
            onChange={(next) => {
              const value = toIsoDate(next)
              if (value !== day.date) save({ date: value })
            }}
          />
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-title`}>Title</label>
        </dt>
        <dd>
          <Input
            id={`${id}-title`}
            placeholder="Such as Old Quarter and Hoan Kiem"
            maxLength={MAX_NAME_LENGTH}
            {...titleField}
            className="h-8"
          />
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-note`}>Note</label>
        </dt>
        <dd>
          <Textarea
            id={`${id}-note`}
            placeholder="Add a note"
            {...noteField}
            className="resize-none"
          />
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-links`}>Links</label>
        </dt>
        <dd>
          <LinksField
            id={`${id}-links`}
            links={day.links}
            onChange={(links) => saveAsync({ links })}
          />
        </dd>

        <dt className="text-sm text-muted-foreground">Stay</dt>
        <dd>
          {dayStays.length > 0 ? (
            <StayNames stays={dayStays} />
          ) : (
            <p className="text-sm text-muted-foreground">
              No stay for this day
            </p>
          )}
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-budget`}>Budget</label>
        </dt>
        <dd className="flex flex-col gap-3">
          <CostField
            id={`${id}-budget`}
            value={day.budget}
            onChange={(budget) => save({ budget })}
          />
          {day.budget !== undefined ? (
            <BudgetMeter spent={spent} budget={day.budget} />
          ) : null}
        </dd>

        <dt className="text-sm text-muted-foreground">Spent</dt>
        <dd className="text-sm tabular-nums">
          {formatVnd(spent)}
          <span className="text-muted-foreground">
            {" "}
            · {day.stops.length === 1 ? "1 stop" : `${day.stops.length} stops`}
          </span>
        </dd>
      </dl>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={`Delete day ${number}?`}
        description={
          day.stops.length > 0
            ? `Its ${day.stops.length === 1 ? "stop" : `${day.stops.length} stops`} will be deleted too. You cannot undo this.`
            : "This day will be deleted. You cannot undo this."
        }
        isPending={isDeleting}
        onConfirm={() => remove({ id: day._id })}
      />
    </div>
  )
}

function StayNames({ stays }: { stays: Stay[] }) {
  return (
    <ul className="flex flex-col gap-3 text-sm">
      {stays.map((stay) => (
        <li key={stay._id} className="flex min-w-0 flex-col gap-1.5">
          <span className="truncate">{stay.name}</span>
          {stay.location ? (
            <span className="truncate text-xs text-muted-foreground">
              {stay.location}
            </span>
          ) : null}
          <LinkList links={stay.links} />
        </li>
      ))}
    </ul>
  )
}
