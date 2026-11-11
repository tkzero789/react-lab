/* Recent todo locations for the location picker */

import type { LocationValue } from "@/lib/places"
import { Todo } from "./types"

const MAX_RECENT = 6

/* Newest first, without duplicates */
export function recentLocations(todos: Todo[]): LocationValue[] {
  const seen = new Set<string>()
  return [...todos]
    .sort((a, b) => b._creationTime - a._creationTime)
    .flatMap((todo) => {
      const location = todo.location.trim()
      if (!location || seen.has(location)) return []
      seen.add(location)
      return [{ location, coordinates: todo.coordinates ?? null }]
    })
    .slice(0, MAX_RECENT)
}
