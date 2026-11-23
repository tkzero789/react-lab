/* Trip functions for the MCP tools. They address days by date and use the same checks as the app. */

import { ConvexError, v } from "convex/values"
import type { Id } from "../_generated/dataModel"
import {
  internalMutation,
  internalQuery,
  type QueryCtx,
} from "../_generated/server"
import { coordinatesInput, linkInput, transportInput } from "../schema"
import {
  cleanDate,
  createDay,
  deleteDay,
  findDay,
  nextDate,
  updateDay,
  updateDayArgs,
} from "../tripDays"
import { createStay, getOwnStay, updateStay } from "../tripStays"
import { createStop, getOwnStop, moveStop, updateStop } from "../tripStops"
import {
  createTrip,
  deleteStop,
  getOwnTrip,
  listDays,
  listStays,
  listStops,
  listTripSummaries,
  updateTrip,
  updateTripArgs,
} from "../trips"
import { MAX_DAYS_PER_TRIP } from "../../types/trip"

const stopFields = {
  name: v.optional(v.string()),
  location: v.optional(v.string()),
  coordinates: v.optional(v.union(coordinatesInput, v.null())),
  mapsUrl: v.optional(v.string()),
  transport: v.optional(v.union(transportInput, v.null())),
  cost: v.optional(v.union(v.number(), v.null())),
  note: v.optional(v.string()),
  links: v.optional(v.array(linkInput)),
}

const stayFields = {
  location: v.optional(v.string()),
  coordinates: v.optional(v.union(coordinatesInput, v.null())),
  note: v.optional(v.string()),
  links: v.optional(v.array(linkInput)),
}

async function dayIdForDate(ctx: QueryCtx, tripId: Id<"trips">, date: string) {
  const day = await findDay(ctx, tripId, cleanDate(date))
  if (!day) {
    throw new ConvexError(
      `The trip has no day on ${date}. Call get_trip to see its days.`
    )
  }
  return day._id
}

async function dayIdsForDates(
  ctx: QueryCtx,
  tripId: Id<"trips">,
  dates: string[] | null
) {
  if (dates === null) return null
  return await Promise.all(dates.map((date) => dayIdForDate(ctx, tripId, date)))
}

export const listTrips = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const trips = await listTripSummaries(ctx, userId)
    return trips.map((trip) => ({
      id: trip._id,
      name: trip.name,
      startDate: trip.startDate,
      endDate: trip.endDate,
      dayCount: trip.dayCount,
      stopCount: trip.stopCount,
    }))
  },
})

/* A compact tree without file URLs or internal fields, so it costs the agent few tokens */
export const getTrip = internalQuery({
  args: { userId: v.id("users"), tripId: v.id("trips") },
  handler: async (ctx, { userId, tripId }) => {
    const trip = await getOwnTrip(ctx, userId, tripId)
    const days = await listDays(ctx, tripId)
    const stops = (await listStops(ctx, tripId)).sort(
      (a, b) => a.order - b.order
    )
    const stays = await listStays(ctx, tripId)
    const dateOf = new Map(days.map((day) => [day._id, day.date]))

    return {
      id: trip._id,
      name: trip.name,
      note: trip.note,
      summary: trip.summary,
      links: trip.links,
      food: trip.food ?? [],
      arrival: trip.arrival,
      departure: trip.departure,
      stays: stays.map((stay) => ({
        id: stay._id,
        name: stay.name,
        location: stay.location,
        coordinates: stay.coordinates,
        note: stay.note,
        links: stay.links,
        dates: stay.dayIds?.map((id) => dateOf.get(id)) ?? "every day",
      })),
      days: days.map((day) => ({
        date: day.date,
        note: day.note,
        budget: day.budget,
        links: day.links,
        stops: stops
          .filter((stop) => stop.dayId === day._id)
          .map((stop) => ({
            id: stop._id,
            name: stop.name,
            location: stop.location || undefined,
            coordinates: stop.coordinates,
            mapsUrl: stop.mapsUrl,
            transport: stop.transport,
            cost: stop.cost,
            note: stop.note,
            links: stop.links,
            attachmentCount: stop.attachments?.length || undefined,
          })),
      })),
    }
  },
})

export const createTripWithDays = internalMutation({
  args: {
    userId: v.id("users"),
    name: v.string(),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
  },
  handler: async (ctx, { userId, name, startDate, endDate }) => {
    if ((startDate === undefined) !== (endDate === undefined)) {
      throw new ConvexError("Send both startDate and endDate, or neither")
    }
    const tripId = await createTrip(ctx, userId, name)
    if (startDate === undefined || endDate === undefined) return { tripId }

    const end = cleanDate(endDate)
    if (cleanDate(startDate) > end) {
      throw new ConvexError("The start date is after the end date")
    }
    const dates = [startDate]
    for (let date = startDate; date < end; ) {
      if (dates.length >= MAX_DAYS_PER_TRIP) {
        throw new ConvexError(`A trip can have up to ${MAX_DAYS_PER_TRIP} days`)
      }
      date = nextDate(date)
      dates.push(date)
    }
    for (const date of dates) {
      await createDay(ctx, userId, { tripId, date, today: date })
    }
    return { tripId, dates }
  },
})

export const updateTripFields = internalMutation({
  args: { userId: v.id("users"), ...updateTripArgs },
  handler: async (ctx, { userId, ...args }) => {
    await updateTrip(ctx, userId, args)
  },
})

export const addDays = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.id("trips"),
    dates: v.array(v.string()),
  },
  handler: async (ctx, { userId, tripId, dates }) => {
    for (const date of dates) {
      await createDay(ctx, userId, { tripId, date, today: date })
    }
  },
})

export const updateDayByDate = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.id("trips"),
    date: v.string(),
    newDate: updateDayArgs.date,
    note: updateDayArgs.note,
    links: updateDayArgs.links,
    budget: updateDayArgs.budget,
  },
  handler: async (ctx, { userId, tripId, date, newDate, ...fields }) => {
    await getOwnTrip(ctx, userId, tripId)
    const id = await dayIdForDate(ctx, tripId, date)
    await updateDay(ctx, userId, { id, date: newDate, ...fields })
  },
})

/* One mutation for the whole list, so a failed stop adds none of them */
export const addStops = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.id("trips"),
    date: v.string(),
    stops: v.array(v.object({ ...stopFields, name: v.string() })),
  },
  handler: async (ctx, { userId, tripId, date, stops }) => {
    await getOwnTrip(ctx, userId, tripId)
    const dayId = await dayIdForDate(ctx, tripId, date)
    const ids = []
    for (const { name, ...fields } of stops) {
      const id = await createStop(ctx, userId, { dayId, name })
      await updateStop(ctx, userId, { id, ...fields })
      ids.push(id)
    }
    return ids
  },
})

export const updateStopFields = internalMutation({
  args: {
    userId: v.id("users"),
    stopId: v.id("tripStops"),
    date: v.optional(v.string()),
    ...stopFields,
  },
  handler: async (ctx, { userId, stopId, date, ...fields }) => {
    const stop = await getOwnStop(ctx, userId, stopId)
    const dayId =
      date === undefined
        ? undefined
        : await dayIdForDate(ctx, stop.tripId, date)
    await updateStop(ctx, userId, { id: stopId, dayId, ...fields })
  },
})

export const moveStopToDate = internalMutation({
  args: {
    userId: v.id("users"),
    stopId: v.id("tripStops"),
    date: v.string(),
    index: v.number(),
  },
  handler: async (ctx, { userId, stopId, date, index }) => {
    const stop = await getOwnStop(ctx, userId, stopId)
    const dayId = await dayIdForDate(ctx, stop.tripId, date)
    await moveStop(ctx, userId, { id: stopId, dayId, index })
  },
})

export const addStay = internalMutation({
  args: {
    userId: v.id("users"),
    tripId: v.id("trips"),
    name: v.string(),
    dates: v.optional(v.array(v.string())),
    ...stayFields,
  },
  handler: async (ctx, { userId, tripId, name, dates, ...fields }) => {
    const id = await createStay(ctx, userId, { tripId, name })
    const dayIds =
      dates === undefined ? undefined : await dayIdsForDates(ctx, tripId, dates)
    await updateStay(ctx, userId, { id, dayIds, ...fields })
    return id
  },
})

export const updateStayFields = internalMutation({
  args: {
    userId: v.id("users"),
    stayId: v.id("tripStays"),
    name: v.optional(v.string()),
    dates: v.optional(v.union(v.array(v.string()), v.null())),
    ...stayFields,
  },
  handler: async (ctx, { userId, stayId, dates, ...fields }) => {
    const stay = await getOwnStay(ctx, userId, stayId)
    const dayIds =
      dates === undefined
        ? undefined
        : await dayIdsForDates(ctx, stay.tripId, dates)
    await updateStay(ctx, userId, { id: stayId, dayIds, ...fields })
  },
})

export const deleteDayByDate = internalMutation({
  args: { userId: v.id("users"), tripId: v.id("trips"), date: v.string() },
  handler: async (ctx, { userId, tripId, date }) => {
    await getOwnTrip(ctx, userId, tripId)
    await deleteDay(ctx, userId, await dayIdForDate(ctx, tripId, date))
  },
})

/* A mutation is one transaction, so an invalid ID rolls back every delete */
export const deleteStops = internalMutation({
  args: { userId: v.id("users"), stopIds: v.array(v.id("tripStops")) },
  handler: async (ctx, { userId, stopIds }) => {
    for (const id of new Set(stopIds)) {
      await deleteStop(ctx, await getOwnStop(ctx, userId, id))
    }
  },
})

export const deleteStay = internalMutation({
  args: { userId: v.id("users"), stayId: v.id("tripStays") },
  handler: async (ctx, { userId, stayId }) => {
    await getOwnStay(ctx, userId, stayId)
    await ctx.db.delete(stayId)
  },
})
