"use client"

/* Location field for the todo panels that offers recent todo locations */

import { useQuery } from "@tanstack/react-query"
import React from "react"
import LocationField from "@/components/map/location-field"
import { todoQueries } from "@/lib/query-options"
import { recentLocations } from "../locations"

export default function TodoLocationField(
  props: Omit<React.ComponentProps<typeof LocationField>, "recent">
) {
  const { data: recent = [] } = useQuery({
    ...todoQueries.list(),
    select: recentLocations,
  })
  return <LocationField {...props} recent={recent} />
}
