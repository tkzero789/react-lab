"use client"

/* Full-screen dialog that presents the trip to its owner */

import { Dialog, DialogContent } from "@/components/ui/dialog"
import TripPresentation from "./trip-presentation"
import type { SharedTrip } from "../../types"

type Props = {
  trip: SharedTrip
  /* The slide to start on. Null closes the presentation. */
  startSlide: number | null
  onClose: () => void
}

export default function TripPresent({ trip, startSlide, onClose }: Props) {
  return (
    <Dialog
      open={startSlide !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="h-dvh max-h-none w-dvw max-w-none rounded-none ring-0 md:max-h-none md:max-w-none">
        {/* The dialog unmounts its content when it closes, so each open starts on its own slide. The start slide is read only on mount, so the close animation keeps the last slide. */}
        <TripPresentation
          trip={trip}
          startSlide={startSlide ?? 0}
          variant="dialog"
        />
      </DialogContent>
    </Dialog>
  )
}
