/* Trip planner limits and transport modes that the Convex functions and the UI share */

export const MAX_TRIPS = 50

export const MAX_DAYS_PER_TRIP = 60

export const MAX_STOPS_PER_DAY = 30

export { MAX_LINKS } from "./links"

export const MAX_NAME_LENGTH = 80

export const MAX_NOTE_LENGTH = 2000

/* VND has no minor unit, so a cost is a whole number of dong */
export const MAX_COST = 1_000_000_000_000

export const TRANSPORTS = [
  "walk",
  "motorbike",
  "car",
  "bus",
  "train",
  "boat",
  "plane",
] as const

export type Transport = (typeof TRANSPORTS)[number]

/* ISO dates sort in date order as plain strings */
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/* The value format of a time input, without seconds */
export const TIME_PATTERN = /^\d{2}:\d{2}$/

export const MAX_STAYS = 30

/* Food places are a list of links, so this limit replaces MAX_LINKS for them */
export const MAX_FOOD_LINKS = 30

/* A leg usually has a ticket and a booking, so it needs fewer links than a stop */
export const MAX_LEG_LINKS = 5

/* An LLM summary of a long trip is a few thousand characters. A Convex document can hold 1 MB. */
export const MAX_SUMMARY_LENGTH = 20_000
