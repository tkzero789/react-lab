/* Stops of a trip day, such as a place to see, a meal, or a hotel, in visit order */

import { ConvexError, v, type ObjectType } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, type MutationCtx, type QueryCtx } from "./_generated/server"
import { cleanFileSources, replaceFiles } from "./files"
import {
  coordinatesInput,
  fileSourceInput,
  linkInput,
  transportInput,
} from "./schema"
import { getOwnDay } from "./tripDays"
import {
  cleanAmount,
  cleanLinks,
  cleanName,
  cleanNote,
  deleteStop,
  requireUserId,
} from "./trips"
import { cleanUrl } from "./urls"
import { MAX_ATTACHMENTS } from "../types/files"
import { MAX_STOPS_PER_DAY } from "../types/trip"

export async function getOwnStop(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"tripStops">
) {
  const stop = await ctx.db.get(id)
  if (!stop || stop.userId !== userId) {
    throw new ConvexError("Stop not found")
  }
  return stop
}

async function listDayStops(ctx: QueryCtx, dayId: Id<"tripDays">) {
  return await ctx.db
    .query("tripStops")
    .withIndex("by_day_and_order", (q) => q.eq("dayId", dayId))
    .collect()
}

async function nextOrder(ctx: QueryCtx, dayId: Id<"tripDays">) {
  const stops = await listDayStops(ctx, dayId)
  if (stops.length >= MAX_STOPS_PER_DAY) {
    throw new ConvexError(`A day can have up to ${MAX_STOPS_PER_DAY} stops`)
  }
  return (stops.at(-1)?.order ?? 0) + 1
}

export async function createStop(
  ctx: MutationCtx,
  userId: Id<"users">,
  args: { dayId: Id<"tripDays">; name: string }
) {
  const { dayId, name } = args
  const day = await getOwnDay(ctx, userId, dayId)

  return await ctx.db.insert("tripStops", {
    userId,
    tripId: day.tripId,
    dayId,
    order: await nextOrder(ctx, dayId),
    name: cleanName(name, "Stop name"),
    location: "",
    links: [],
  })
}

export const create = mutation({
  args: { dayId: v.id("tripDays"), name: v.string() },
  handler: async (ctx, args) => {
    return await createStop(ctx, await requireUserId(ctx), args)
  },
})

export const updateStopArgs = {
  id: v.id("tripStops"),
  /* A new day puts the stop last in that day */
  dayId: v.optional(v.id("tripDays")),
  name: v.optional(v.string()),
  location: v.optional(v.string()),
  /* Null removes the pin */
  coordinates: v.optional(v.union(coordinatesInput, v.null())),
  /* An empty string removes the link */
  mapsUrl: v.optional(v.string()),
  /* Null removes the value */
  transport: v.optional(v.union(transportInput, v.null())),
  cost: v.optional(v.union(v.number(), v.null())),
  /* An empty string removes the note */
  note: v.optional(v.string()),
  links: v.optional(v.array(linkInput)),
  attachments: v.optional(v.array(fileSourceInput)),
  /* Null removes the thumbnail */
  thumbnail: v.optional(v.union(fileSourceInput, v.null())),
}

export async function updateStop(
  ctx: MutationCtx,
  userId: Id<"users">,
  args: ObjectType<typeof updateStopArgs>
) {
  const stop = await getOwnStop(ctx, userId, args.id)

  const patch: Partial<Doc<"tripStops">> = {}
  if (args.dayId !== undefined && args.dayId !== stop.dayId) {
    const day = await getOwnDay(ctx, userId, args.dayId)
    if (day.tripId !== stop.tripId) {
      throw new ConvexError("The day is in a different trip")
    }
    patch.dayId = args.dayId
    patch.order = await nextOrder(ctx, args.dayId)
  }
  if (args.name !== undefined) patch.name = cleanName(args.name, "Stop name")
  if (args.location !== undefined) patch.location = args.location.trim()
  if (args.mapsUrl !== undefined) {
    patch.mapsUrl = args.mapsUrl.trim() ? cleanUrl(args.mapsUrl) : undefined
  }
  if (args.transport !== undefined) {
    patch.transport = args.transport ?? undefined
  }
  if (args.cost !== undefined) patch.cost = cleanAmount(args.cost)
  if (args.note !== undefined) patch.note = cleanNote(args.note)
  if (args.links !== undefined) patch.links = cleanLinks(args.links)
  if (args.attachments !== undefined) {
    const attachments = await cleanFileSources(ctx, args.attachments, {
      max: MAX_ATTACHMENTS,
    })
    await replaceFiles(ctx, stop.attachments ?? [], attachments)
    patch.attachments = attachments
  }
  if (args.thumbnail !== undefined) {
    const [thumbnail] = await cleanFileSources(
      ctx,
      args.thumbnail ? [args.thumbnail] : [],
      { max: 1, imageOnly: true }
    )
    await replaceFiles(ctx, [stop.thumbnail], [thumbnail])
    patch.thumbnail = thumbnail
  }

  /* Typed text without a pin must not keep the pin of the old place */
  const isNewText =
    args.location !== undefined && args.location.trim() !== stop.location
  if (args.coordinates !== undefined) {
    patch.coordinates = args.coordinates ?? undefined
  } else if (isNewText) {
    patch.coordinates = undefined
  }

  await ctx.db.patch(args.id, patch)
}

/* Every field is optional, so an autosave sends only the field that changed */
export const update = mutation({
  args: updateStopArgs,
  handler: async (ctx, args) => {
    await updateStop(ctx, await requireUserId(ctx), args)
  },
})

/* The index is the new position in the day, the same as arrayMove on the client. The day can be a different day of the same trip. */
export async function moveStop(
  ctx: MutationCtx,
  userId: Id<"users">,
  args: { id: Id<"tripStops">; dayId: Id<"tripDays">; index: number }
) {
  const { id, dayId, index } = args
  const stop = await getOwnStop(ctx, userId, id)
  if (!Number.isInteger(index)) {
    throw new ConvexError("The position must be a whole number")
  }
  const day = await getOwnDay(ctx, userId, dayId)
  if (day.tripId !== stop.tripId) {
    throw new ConvexError("The day is in a different trip")
  }

  const stops = (await listDayStops(ctx, dayId)).filter(
    (item) => item._id !== id
  )
  if (stops.length >= MAX_STOPS_PER_DAY) {
    throw new ConvexError(`A day can have up to ${MAX_STOPS_PER_DAY} stops`)
  }
  stops.splice(Math.min(Math.max(index, 0), stops.length), 0, stop)

  /* Renumber the day instead of a fractional order. A day has few stops, so the writes stay cheap. The old day keeps a gap, which is harmless because only the sort order counts. */
  for (const [position, item] of stops.entries()) {
    if (item.order !== position + 1 || item.dayId !== dayId) {
      await ctx.db.patch(item._id, { dayId, order: position + 1 })
    }
  }
}

export const move = mutation({
  args: { id: v.id("tripStops"), dayId: v.id("tripDays"), index: v.number() },
  handler: async (ctx, args) => {
    await moveStop(ctx, await requireUserId(ctx), args)
  },
})

export const remove = mutation({
  args: { id: v.id("tripStops") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await deleteStop(ctx, await getOwnStop(ctx, userId, id))
  },
})
