/* Days of a trip. Each day has one unique date in its trip. */

import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, type QueryCtx } from "./_generated/server"
import { linkInput } from "./schema"
import {
  cleanAmount,
  cleanLinks,
  cleanName,
  cleanNote,
  deleteStop,
  getOwnTrip,
  listStays,
  requireUserId,
} from "./trips"
import { DATE_PATTERN, MAX_DAYS_PER_TRIP } from "../types/trip"

export async function getOwnDay(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"tripDays">
) {
  const day = await ctx.db.get(id)
  if (!day || day.userId !== userId) {
    throw new ConvexError("Day not found")
  }
  return day
}

function cleanDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`)
  if (
    !DATE_PATTERN.test(value) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new ConvexError(`“${value}” is not a valid date`)
  }
  return value
}

/* Use UTC math because the date has no time zone. Local math can skip a day at a DST change. */
function nextDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

async function findDay(ctx: QueryCtx, tripId: Id<"trips">, date: string) {
  return await ctx.db
    .query("tripDays")
    .withIndex("by_trip_and_date", (q) =>
      q.eq("tripId", tripId).eq("date", date)
    )
    .first()
}

/* Without a date, the day goes after the last day of the trip. A new trip starts on the client's today. */
export const create = mutation({
  args: {
    tripId: v.id("trips"),
    date: v.optional(v.string()),
    today: v.string(),
  },
  handler: async (ctx, { tripId, date, today }) => {
    const userId = await requireUserId(ctx)
    await getOwnTrip(ctx, userId, tripId)

    const days = await ctx.db
      .query("tripDays")
      .withIndex("by_trip_and_date", (q) => q.eq("tripId", tripId))
      .collect()
    if (days.length >= MAX_DAYS_PER_TRIP) {
      throw new ConvexError(`A trip can have up to ${MAX_DAYS_PER_TRIP} days`)
    }

    const last = days.at(-1)
    const newDate = cleanDate(
      date ?? (last ? nextDate(last.date) : cleanDate(today))
    )
    if (days.some((day) => day.date === newDate)) {
      throw new ConvexError("This trip already has a day on that date")
    }

    return await ctx.db.insert("tripDays", {
      userId,
      tripId,
      date: newDate,
      links: [],
    })
  },
})

/* Every field is optional, so an autosave sends only the field that changed */
export const update = mutation({
  args: {
    id: v.id("tripDays"),
    date: v.optional(v.string()),
    /* An empty string removes the title */
    title: v.optional(v.string()),
    note: v.optional(v.string()),
    links: v.optional(v.array(linkInput)),
    /* Null removes the budget */
    budget: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, { id, date, title, note, links, budget }) => {
    const userId = await requireUserId(ctx)
    const day = await getOwnDay(ctx, userId, id)

    const patch: Partial<Doc<"tripDays">> = {}
    if (date !== undefined && date !== day.date) {
      const existing = await findDay(ctx, day.tripId, cleanDate(date))
      if (existing) {
        throw new ConvexError("This trip already has a day on that date")
      }
      patch.date = date
    }
    if (title !== undefined) {
      patch.title = title.trim() ? cleanName(title, "Day title") : undefined
    }
    if (note !== undefined) patch.note = cleanNote(note)
    if (links !== undefined) patch.links = cleanLinks(links)
    if (budget !== undefined) patch.budget = cleanAmount(budget)
    await ctx.db.patch(id, patch)
  },
})

export const remove = mutation({
  args: { id: v.id("tripDays") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    const day = await getOwnDay(ctx, userId, id)

    const stops = await ctx.db
      .query("tripStops")
      .withIndex("by_day_and_order", (q) => q.eq("dayId", id))
      .collect()
    for (const stop of stops) await deleteStop(ctx, stop)

    /* A stay keeps an empty day list, so a stay for this day only does not become a stay for the whole trip */
    for (const stay of await listStays(ctx, day.tripId)) {
      if (stay.dayIds?.includes(id)) {
        await ctx.db.patch(stay._id, {
          dayIds: stay.dayIds.filter((dayId) => dayId !== id),
        })
      }
    }
    await ctx.db.delete(id)
  },
})
