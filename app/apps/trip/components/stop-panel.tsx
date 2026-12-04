"use client"

/* Side panel that edits one stop of a trip day. Each change saves at once. */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import { ExternalLinkIcon } from "lucide-react"
import React from "react"
import AttachmentField from "@/components/attachments/attachment-field"
import LocationField from "@/components/map/location-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import type { LocationValue } from "@/lib/places"
import { toast } from "@/lib/toast"
import { normalizeUrl } from "@/lib/url"
import CostField from "./cost-field"
import DeleteDialog from "../../components/delete-dialog"
import LinksField from "../../components/links-field"
import PanelHeader from "../../components/panel-header"
import TransportField from "./transport-field"
import { formatDay } from "../lib/dates"
import type { Stop, TripDetail } from "../types"

type StopPatch = Omit<FunctionArgs<typeof api.tripStops.update>, "id">

type Props = {
  stop: Stop
  trip: TripDetail
  onClose: () => void
  onDeleted: () => void
}

export default function StopPanel({ stop, trip, onClose, onDeleted }: Props) {
  const id = React.useId()
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)

  const updateStop = useConvexMutation(api.tripStops.update)
  const {
    mutate: save,
    mutateAsync: saveAsync,
    isPending: isSaving,
    variables,
  } = useMutation({
    mutationFn: (patch: StopPatch) => updateStop({ id: stop._id, ...patch }),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.tripStops.remove),
    onSuccess: () => {
      setIsDeleteOpen(false)
      onDeleted()
    },
    onError: (error) => toast.error(error.message),
  })

  /* Show the new select values at once. The live query catches up a moment later. */
  const dayId = isSaving && variables?.dayId ? variables.dayId : stop.dayId
  const transport =
    isSaving && variables?.transport !== undefined
      ? (variables.transport ?? undefined)
      : stop.transport

  const dayIndex = trip.days.findIndex((day) => day._id === stop.dayId)
  const stopNumber =
    (trip.days[dayIndex]?.stops.findIndex((item) => item._id === stop._id) ??
      0) + 1

  const nameField = useCommitOnBlur(stop.name, (next) => {
    const name = next.trim()
    if (!name || name === stop.name) return false
    save({ name })
  })

  const noteField = useCommitOnBlur(
    stop.note ?? "",
    (next) => {
      if (next.trim() === (stop.note ?? "")) return false
      save({ note: next })
    },
    { multiline: true }
  )

  /* Keep invalid text in the field, so the user can fix it. The error hides when the text changes. */
  const [invalidMapsText, setInvalidMapsText] = React.useState<string | null>(
    null
  )
  const mapsField = useCommitOnBlur(stop.mapsUrl ?? "", (next) => {
    const href = next.trim() ? normalizeUrl(next) : ""
    if (href === null) {
      setInvalidMapsText(next)
      return
    }
    if (href === (stop.mapsUrl ?? "")) return false
    save({ mapsUrl: href })
  })
  const isMapsInvalid = mapsField.value === invalidMapsText

  /* Other stops of this trip, so a place that the trip visits again is one click away */
  const recent = React.useMemo(() => {
    const seen = new Set<string>([stop.location])
    const items: LocationValue[] = []
    for (const item of trip.days.flatMap((day) => day.stops)) {
      if (!item.location || seen.has(item.location)) continue
      seen.add(item.location)
      items.push({
        location: item.location,
        coordinates: item.coordinates ?? null,
      })
    }
    return items.slice(0, 6)
  }, [trip.days, stop.location])

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PanelHeader
        title={`Day ${dayIndex + 1} · Stop ${stopNumber}`}
        deleteLabel="Delete stop"
        onDelete={() => setIsDeleteOpen(true)}
        onClose={onClose}
      />

      <div>
        <label htmlFor={`${id}-name`} className="sr-only">
          Stop name
        </label>
        <textarea
          id={`${id}-name`}
          rows={1}
          {...nameField}
          className="-mx-2.5 field-sizing-content w-[calc(100%+1.25rem)] resize-none rounded-md bg-transparent px-2.5 py-1.5 text-xl leading-snug font-medium outline-none hover:bg-button-ghost-hover focus-visible:bg-input focus-visible:ring-1 focus-visible:ring-ring active:bg-button-ghost-hover"
        />
      </div>

      <dl className="grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-x-4 gap-y-6">
        <dt className="pt-1 text-sm text-muted-foreground">Thumbnail</dt>
        <dd>
          <AttachmentField
            files={stop.thumbnailFile ? [stop.thumbnailFile] : []}
            max={1}
            accept="image/*"
            label="Thumbnail"
            allowLinks
            onSave={([thumbnail]) => save({ thumbnail: thumbnail ?? null })}
          />
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-location`}>Location</label>
        </dt>
        <dd className="flex flex-col gap-2">
          <LocationField
            id={`${id}-location`}
            value={{
              location: stop.location,
              coordinates: stop.coordinates ?? null,
            }}
            recent={recent}
            onChange={(next) => save(next)}
          />
          <div className="flex gap-2">
            <Input
              inputMode="url"
              aria-label="Google Maps link"
              placeholder="Paste a Google Maps link"
              {...mapsField}
              aria-invalid={isMapsInvalid ? true : undefined}
              aria-describedby={isMapsInvalid ? `${id}-maps-error` : undefined}
              className="min-w-0 flex-1"
            />
            {stop.mapsUrl ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="muted"
                      size="icon"
                      aria-label="Open the map link"
                      nativeButton={false}
                      render={
                        <a
                          href={stop.mapsUrl}
                          target="_blank"
                          rel="noreferrer"
                        />
                      }
                    />
                  }
                >
                  <ExternalLinkIcon />
                </TooltipTrigger>
                <TooltipContent>Open map link</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
          {isMapsInvalid ? (
            <p id={`${id}-maps-error`} className="text-xs text-destructive">
              Enter a web link, such as maps.app.goo.gl/abc
            </p>
          ) : null}
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-day`}>Day</label>
        </dt>
        <dd>
          <Select
            value={dayId}
            onValueChange={(next) => save({ dayId: next as Id<"tripDays"> })}
          >
            <SelectTrigger id={`${id}-day`} className="w-full">
              <SelectValue>
                {(value: string) => {
                  const index = trip.days.findIndex((day) => day._id === value)
                  const day = trip.days[index]
                  return day ? `Day ${index + 1} · ${formatDay(day.date)}` : ""
                }}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {trip.days.map((day, index) => (
                <SelectItem key={day._id} value={day._id}>
                  Day {index + 1} · {formatDay(day.date)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-transport`}>Getting here</label>
        </dt>
        <dd>
          <TransportField
            id={`${id}-transport`}
            value={transport}
            onChange={(next) => save({ transport: next })}
          />
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-cost`}>Cost</label>
        </dt>
        <dd>
          <CostField
            id={`${id}-cost`}
            value={stop.cost}
            onChange={(cost) => save({ cost })}
          />
        </dd>

        <dt className="pt-2 text-sm text-muted-foreground">
          <label htmlFor={`${id}-note`}>Note</label>
        </dt>
        <dd>
          <Textarea
            id={`${id}-note`}
            placeholder="Opening hours, what to order, or tips"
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
            links={stop.links}
            onChange={(links) => saveAsync({ links })}
          />
        </dd>

        <dt className="pt-1 text-sm text-muted-foreground">Attachments</dt>
        <dd>
          <AttachmentField
            files={stop.files}
            allowLinks
            onSave={(attachments) => save({ attachments })}
          />
        </dd>
      </dl>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete this stop?"
        description={`“${stop.name}” will be deleted. You cannot undo this.`}
        isPending={isDeleting}
        onConfirm={() => remove({ id: stop._id })}
      />
    </div>
  )
}
