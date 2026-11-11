"use client"

/* Location field that opens the map dialog on click */

import { MapPinIcon } from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { type LocationValue } from "@/lib/places"
import LocationDialog from "./location-dialog"

type Props = {
  id: string
  value: LocationValue
  onChange: (value: LocationValue) => void
  /* Locations to offer before the user types */
  recent: LocationValue[]
  placeholder?: string
}

export default function LocationField({
  id,
  value,
  onChange,
  recent,
  placeholder = "No location",
}: Props) {
  const [open, setOpen] = React.useState(false)

  function pick(next: LocationValue) {
    const isSame =
      next.location === value.location &&
      next.coordinates?.latitude === value.coordinates?.latitude &&
      next.coordinates?.longitude === value.coordinates?.longitude
    if (!isSame) onChange(next)
  }

  return (
    <>
      <Button
        id={id}
        variant="input"
        onClick={() => setOpen(true)}
        className={cn("w-full", open && "ring ring-ring")}
      >
        <MapPinIcon data-icon="inline-start" />
        <span className="truncate">{value.location || placeholder}</span>
      </Button>
      <LocationDialog
        open={open}
        onOpenChange={setOpen}
        value={value}
        recent={recent}
        onPick={pick}
      />
    </>
  )
}
