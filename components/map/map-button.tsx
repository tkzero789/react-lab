"use client"

/* Icon button that floats on a map, with a tooltip for its label */

import React from "react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export default function MapButton({
  label,
  ...props
}: React.ComponentProps<typeof Button> & { label: string }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={label}
            className="shadow-md"
            {...props}
          />
        }
      />
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  )
}
