/* Stays of a trip, such as a hotel or a homestay, each for the whole trip or for some of its days */

import { ConvexError, v, type ObjectType } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, type MutationCtx, type QueryCtx } from "./_generated/server"
import { coordinatesInput, linkInput } from "./schema"
import {
  cleanName,
  cleanNote,
  getOwnTrip,
  listStays,
  requireUserId,
} from "./trips"
import { cleanLinks } from "./urls"
import { MAX_STAYS } from "../types/trip"

export async function getOwnStay(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"tripStays">
) {
  const stay = await ctx.db.get(id)
  if (!stay || stay.userId !== userId) {
    throw new ConvexError("Stay not found")
  }
  return stay
}

/* A day of another trip must not show in this trip */
async function cleanDayIds(
  ctx: QueryCtx,
  tripId: Id<"trips">,
  dayIds: Id<"tripDays">[]
) {
  const unique = [...new Set(dayIds)]
  for (const id of unique) {
    const day = await ctx.db.get(id)
    if (!day || day.tripId !== tripId) {
      throw new ConvexError("A day was not found in this trip")
    }
  }
  return unique
}

export async function createStay(
  ctx: MutationCtx,
  userId: Id<"users">,
  args: { tripId: Id<"trips">; name: string }
) {
  const { tripId, name } = args
  await getOwnTrip(ctx, userId, tripId)

  const stays = await listStays(ctx, tripId)
  if (stays.length >= MAX_STAYS) {
    throw new ConvexError(`A trip can have up to ${MAX_STAYS} stays`)
  }

  return await ctx.db.insert("tripStays", {
    userId,
    tripId,
    name: cleanName(name, "Stay name"),
    links: [],
  })
}

export const create = mutation({
  args: { tripId: v.id("trips"), name: v.string() },
  handler: async (ctx, args) => {
    return await createStay(ctx, await requireUserId(ctx), args)
  },
})

export const updateStayArgs = {
  id: v.id("tripStays"),
  name: v.optional(v.string()),
  /* An empty string removes the location */
  location: v.optional(v.string()),
  /* Null removes the pin */
  coordinates: v.optional(v.union(coordinatesInput, v.null())),
  note: v.optional(v.string()),
  links: v.optional(v.array(linkInput)),
  /* Null sets the stay for every day of the trip */
  dayIds: v.optional(v.union(v.array(v.id("tripDays")), v.null())),
}

export async function updateStay(
  ctx: MutationCtx,
  userId: Id<"users">,
  args: ObjectType<typeof updateStayArgs>
) {
  const stay = await getOwnStay(ctx, userId, args.id)

  const patch: Partial<Doc<"tripStays">> = {}
  if (args.name !== undefined) patch.name = cleanName(args.name, "Stay name")
  if (args.location !== undefined) {
    patch.location = args.location.trim() || undefined
  }
  if (args.note !== undefined) patch.note = cleanNote(args.note)
  if (args.links !== undefined) patch.links = cleanLinks(args.links)
  if (args.dayIds !== undefined) {
    patch.dayIds =
      args.dayIds === null
        ? undefined
        : await cleanDayIds(ctx, stay.tripId, args.dayIds)
  }

  /* Typed text without a pin must not keep the pin of the old place */
  const isNewText =
    args.location !== undefined &&
    args.location.trim() !== (stay.location ?? "")
  if (args.coordinates !== undefined) {
    patch.coordinates = args.coordinates ?? undefined
  } else if (isNewText) {
    patch.coordinates = undefined
  }

  await ctx.db.patch(args.id, patch)
}

/* Every field is optional, so an autosave sends only the field that changed */
export const update = mutation({
  args: updateStayArgs,
  handler: async (ctx, args) => {
    await updateStay(ctx, await requireUserId(ctx), args)
  },
})

export const remove = mutation({
  args: { id: v.id("tripStays") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await getOwnStay(ctx, userId, id)
    await ctx.db.delete(id)
  },
})
