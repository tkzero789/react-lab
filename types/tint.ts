/* Tints that a user can give an item, shared by the Convex functions and the UI */

/* Store the hue name, not a color value. The UI picks the shade for light and dark mode. */
export const TINTS = [
  "gray",
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "blue",
  "violet",
  "pink",
] as const

export type Tint = (typeof TINTS)[number]

export const DEFAULT_TINT: Tint = "gray"

export function isTint(value: string): value is Tint {
  return (TINTS as readonly string[]).includes(value)
}
