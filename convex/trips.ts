/* Trips with their days, stops, and stays, their share links, and the input checks that all trip modules share */

import { ConvexError, v, type Infer, type ObjectType } from "convex/values"
import { internal } from "./_generated/api"
import type { Doc, Id } from "./_generated/dataModel"
import {
  action,
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import { linkInput, transportInput } from "./schema"
import { deleteFiles, resolveFileSources, uploadIds } from "./files"
import { randomSecret } from "./mcp/crypto"
import { cleanLinks } from "./urls"
import { getCurrentUserId } from "./users"
import {
  DATE_PATTERN,
  MAX_COST,
  MAX_FOOD_LINKS,
  MAX_LEG_LINKS,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_SUMMARY_LENGTH,
  MAX_TRIPS,
  TIME_PATTERN,
} from "../types/trip"

type Link = Infer<typeof linkInput>

/* Null removes a field. A missing field keeps the saved value. */
const tripLegPatch = v.object({
  transport: v.optional(v.union(transportInput, v.null())),
  date: v.optional(v.union(v.string(), v.null())),
  time: v.optional(v.union(v.string(), v.null())),
  links: v.optional(v.array(linkInput)),
})

/* The server merges the patch, so two quick saves of different fields do not overwrite each other. An empty leg removes the field. */
function mergeLeg(
  saved: Doc<"trips">["arrival"],
  patch: Infer<typeof tripLegPatch>
) {
  const leg = { links: [] as Link[], ...saved }
  if (patch.transport !== undefined) {
    leg.transport = patch.transport ?? undefined
  }
  if (patch.date !== undefined) {
    if (patch.date !== null && !DATE_PATTERN.test(patch.date)) {
      throw new ConvexError("A date must be YYYY-MM-DD")
    }
    leg.date = patch.date ?? undefined
  }
  if (patch.time !== undefined) {
    if (patch.time !== null && !TIME_PATTERN.test(patch.time)) {
      throw new ConvexError("A time must be HH:mm")
    }
    leg.time = patch.time ?? undefined
  }
  if (patch.links !== undefined) {
    leg.links = cleanLinks(patch.links, MAX_LEG_LINKS)
  }
  const isEmpty =
    !leg.transport && !leg.date && !leg.time && leg.links.length === 0
  return isEmpty ? undefined : leg
}

export async function requireUserId(ctx: QueryCtx | MutationCtx) {
  const userId = await getCurrentUserId(ctx)
  if (!userId) throw new ConvexError("Not authenticated")
  return userId
}

export async function getOwnTrip(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"trips">
) {
  const trip = await ctx.db.get(id)
  if (!trip || trip.userId !== userId) {
    throw new ConvexError("Trip not found")
  }
  return trip
}

export function cleanName(value: string, label: string) {
  const name = value.trim()
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw new ConvexError(`${label} must be 1 to ${MAX_NAME_LENGTH} characters`)
  }
  return name
}

/* An empty note removes the field */
export function cleanNote(value: string) {
  const note = value.trim()
  if (note.length > MAX_NOTE_LENGTH) {
    throw new ConvexError(`A note can have up to ${MAX_NOTE_LENGTH} characters`)
  }
  return note || undefined
}

/* An empty summary removes the field */
function cleanSummary(value: string) {
  const summary = value.trim()
  if (summary.length > MAX_SUMMARY_LENGTH) {
    throw new ConvexError(
      `A summary can have up to ${MAX_SUMMARY_LENGTH.toLocaleString("en-US")} characters`
    )
  }
  return summary || undefined
}

/* Null removes the amount */
export function cleanAmount(value: number | null) {
  if (value === null) return undefined
  if (!Number.isInteger(value) || value < 0 || value > MAX_COST) {
    throw new ConvexError("An amount must be a whole number of dong")
  }
  return value
}

export async function deleteStop(ctx: MutationCtx, stop: Doc<"tripStops">) {
  await deleteFiles(
    ctx,
    uploadIds([...(stop.attachments ?? []), stop.thumbnail])
  )
  await ctx.db.delete(stop._id)
}

export async function listDays(ctx: QueryCtx, tripId: Id<"trips">) {
  return await ctx.db
    .query("tripDays")
    .withIndex("by_trip_and_date", (q) => q.eq("tripId", tripId))
    .collect()
}

export async function listStops(ctx: QueryCtx, tripId: Id<"trips">) {
  return await ctx.db
    .query("tripStops")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()
}

export async function listStays(ctx: QueryCtx, tripId: Id<"trips">) {
  return await ctx.db
    .query("tripStays")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .collect()
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    return await listTripSummaries(ctx, userId)
  },
})

export async function listTripSummaries(ctx: QueryCtx, userId: Id<"users">) {
  const trips = await ctx.db
    .query("trips")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect()

  return await Promise.all(
    trips.map(async (trip) => {
      const days = await listDays(ctx, trip._id)
      const stops = await listStops(ctx, trip._id)
      return {
        _id: trip._id,
        _creationTime: trip._creationTime,
        name: trip.name,
        startDate: days[0]?.date ?? null,
        endDate: days.at(-1)?.date ?? null,
        dayCount: days.length,
        stopCount: stops.length,
      }
    })
  )
}

/* The owner view and the shared view return this same shape, so one UI shows both. A viewer of a shared link must not see the owner or the token. */
async function loadTripDetail(ctx: QueryCtx, trip: Doc<"trips">) {
  const { userId, shareToken, ...fields } = trip
  const days = await listDays(ctx, trip._id)
  const stops = await Promise.all(
    (await listStops(ctx, trip._id)).map(async ({ userId, ...stop }) => {
      const [thumbnailFile] = await resolveFileSources(
        ctx,
        stop.thumbnail ? [stop.thumbnail] : []
      )
      return {
        ...stop,
        files: await resolveFileSources(ctx, stop.attachments ?? []),
        thumbnailFile: thumbnailFile ?? null,
      }
    })
  )
  stops.sort((a, b) => a.order - b.order)
  const stays = (await listStays(ctx, trip._id)).map(
    ({ userId, ...stay }) => stay
  )

  return {
    ...fields,
    food: trip.food ?? [],
    stays,
    days: days.map(({ userId, ...day }) => ({
      ...day,
      stops: stops.filter((stop) => stop.dayId === day._id),
    })),
  }
}

/* Null tells the client that the trip is gone, for example after a delete on the other client */
export const get = query({
  args: { id: v.id("trips") },
  handler: async (ctx, { id }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return null

    const trip = await ctx.db.get(id)
    if (!trip || trip.userId !== userId) return null

    return {
      ...(await loadTripDetail(ctx, trip)),
      shareToken: trip.shareToken ?? null,
    }
  },
})

/* Public, so a viewer does not sign in. Null means that the link is wrong or that the owner stopped sharing. */
export const getShared = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const trip = await ctx.db
      .query("trips")
      .withIndex("by_share_token", (q) => q.eq("shareToken", token))
      .unique()
    if (!trip) return null
    return await loadTripDetail(ctx, trip)
  },
})

/* A query or a mutation gets seeded randomness, so the token comes from an action. A second call replaces the token, and the old link stops working. */
export const share = action({
  args: { id: v.id("trips") },
  handler: async (ctx, { id }): Promise<string> => {
    if (!(await ctx.auth.getUserIdentity())) {
      throw new ConvexError("Not authenticated")
    }
    const token = randomSecret("")
    await ctx.runMutation(internal.trips.setShareToken, { id, token })
    return token
  },
})

/* The action passes its auth to this mutation, so only the owner can share the trip */
export const setShareToken = internalMutation({
  args: { id: v.id("trips"), token: v.string() },
  handler: async (ctx, { id, token }) => {
    await getOwnTrip(ctx, await requireUserId(ctx), id)
    await ctx.db.patch(id, { shareToken: token })
  },
})

export const unshare = mutation({
  args: { id: v.id("trips") },
  handler: async (ctx, { id }) => {
    await getOwnTrip(ctx, await requireUserId(ctx), id)
    await ctx.db.patch(id, { shareToken: undefined })
  },
})

export async function createTrip(
  ctx: MutationCtx,
  userId: Id<"users">,
  name: string
) {
  const trips = await ctx.db
    .query("trips")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect()
  if (trips.length >= MAX_TRIPS) {
    throw new ConvexError(`You can have up to ${MAX_TRIPS} trips`)
  }

  return await ctx.db.insert("trips", {
    userId,
    name: cleanName(name, "Trip name"),
    links: [],
  })
}

export const create = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    return await createTrip(ctx, await requireUserId(ctx), name)
  },
})

export const updateTripArgs = {
  id: v.id("trips"),
  name: v.optional(v.string()),
  note: v.optional(v.string()),
  links: v.optional(v.array(linkInput)),
  food: v.optional(v.array(linkInput)),
  arrival: v.optional(tripLegPatch),
  departure: v.optional(tripLegPatch),
  summary: v.optional(v.string()),
}

export async function updateTrip(
  ctx: MutationCtx,
  userId: Id<"users">,
  args: ObjectType<typeof updateTripArgs>
) {
  const { id, name, note, links, food, arrival, departure, summary } = args
  const trip = await getOwnTrip(ctx, userId, id)

  const patch: Partial<Doc<"trips">> = {}
  if (name !== undefined) patch.name = cleanName(name, "Trip name")
  if (note !== undefined) patch.note = cleanNote(note)
  if (links !== undefined) patch.links = cleanLinks(links)
  if (food !== undefined) patch.food = cleanLinks(food, MAX_FOOD_LINKS)
  if (arrival) patch.arrival = mergeLeg(trip.arrival, arrival)
  if (departure) patch.departure = mergeLeg(trip.departure, departure)
  if (summary !== undefined) patch.summary = cleanSummary(summary)
  await ctx.db.patch(id, patch)
}

/* Every field is optional, so an autosave sends only the field that changed */
export const update = mutation({
  args: updateTripArgs,
  handler: async (ctx, args) => {
    await updateTrip(ctx, await requireUserId(ctx), args)
  },
})

export const remove = mutation({
  args: { id: v.id("trips") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await getOwnTrip(ctx, userId, id)

    for (const stop of await listStops(ctx, id)) await deleteStop(ctx, stop)
    for (const stay of await listStays(ctx, id)) {
      await ctx.db.delete(stay._id)
    }
    for (const day of await listDays(ctx, id)) await ctx.db.delete(day._id)
    await ctx.db.delete(id)
  },
})
