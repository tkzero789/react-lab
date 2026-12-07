import { convexQuery } from "@convex-dev/react-query"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"

// `convexQuery` returns a complete { queryKey, queryFn, gcTime } object derived
// from the Convex function reference + args — no hand-written keys needed.
export const todoQueries = {
  list: () => convexQuery(api.todos.list, {}),
  lists: () => convexQuery(api.todoLists.list, {}),
}

export const tripQueries = {
  list: () => convexQuery(api.trips.list, {}),
  get: (id: Id<"trips"> | null) =>
    convexQuery(api.trips.get, id ? { id } : "skip"),
}

export const boxQueries = {
  list: () => convexQuery(api.boxes.list, {}),
  get: (id: Id<"boxes"> | null) =>
    convexQuery(api.boxes.get, id ? { id } : "skip"),
  items: (scope: "all" | "unboxed" | Id<"boxes">) =>
    convexQuery(api.boxItems.list, { scope }),
  tags: () => convexQuery(api.boxTags.list, {}),
}

export const groceryQueries = {
  items: () => convexQuery(api.groceryItems.list, {}),
  groups: () => convexQuery(api.groceryGroups.list, {}),
}
