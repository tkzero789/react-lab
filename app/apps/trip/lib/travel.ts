/* Travel time estimates from a straight-line distance, and the labels for distance and time */

import type { Transport } from "@/types/trip"

type TravelModel = {
  /* Average speed in km/h on the real path, with stops and traffic, for travel in Vietnam */
  speed: number
  /* A real path is longer than the straight line. The factor converts one to the other. */
  detour: number
  /* Fixed time that does not depend on the distance, such as taxi and climb for a flight */
  extraMinutes: number
  /* A local mode can also move the traveler between a stay and a stop */
  local: boolean
}

const TRAVEL: Record<Transport, TravelModel> = {
  walk: { speed: 4.5, detour: 1.3, extraMinutes: 0, local: true },
  motorbike: { speed: 30, detour: 1.3, extraMinutes: 0, local: true },
  car: { speed: 40, detour: 1.3, extraMinutes: 0, local: true },
  bus: { speed: 35, detour: 1.3, extraMinutes: 0, local: true },
  train: { speed: 50, detour: 1.2, extraMinutes: 0, local: false },
  boat: { speed: 25, detour: 1.1, extraMinutes: 0, local: false },
  plane: { speed: 750, detour: 1, extraMinutes: 20, local: false },
}

export function estimateMinutes(meters: number, transport: Transport) {
  const { speed, detour, extraMinutes } = TRAVEL[transport]
  return extraMinutes + ((meters / 1000) * detour * 60) / speed
}

export function isLocalTransport(transport: Transport) {
  return TRAVEL[transport].local
}

const meterFormat = new Intl.NumberFormat("en-US", {
  style: "unit",
  unit: "meter",
})

const kilometerFormat = new Intl.NumberFormat("en-US", {
  style: "unit",
  unit: "kilometer",
  maximumFractionDigits: 1,
})

/* A decimal adds no information above 10 km */
export function formatDistance(meters: number) {
  if (meters < 1000) return meterFormat.format(Math.round(meters / 10) * 10)
  const kilometers = meters / 1000
  return kilometerFormat.format(
    kilometers >= 10 ? Math.round(kilometers) : kilometers
  )
}

/* The estimate is rough, so round a time above one hour to 5 minutes */
export function formatDuration(minutes: number) {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`
  const rounded = Math.round(minutes / 5) * 5
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}
