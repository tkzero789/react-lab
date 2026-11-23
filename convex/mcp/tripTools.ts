/* MCP tools for trips. The descriptions are the only docs that the agent reads. */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"
import { internal } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import type { ActionCtx } from "../_generated/server"
import {
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  TIME_PATTERN,
  TRANSPORTS,
} from "../../types/trip"
import type { McpAccess } from "../../types/mcp"
import {
  additive,
  date,
  destructive,
  edit,
  readOnly,
  type RunTool,
} from "./shared"

export function tripInstructions(access: McpAccess) {
  return `Trips: plan trips in the React Lab trip planner.
Call list_trips, then get_trip, before you change a trip.
A trip has days (one per date), stops on each day in visit order, and stays (hotels, homestays) for some or all of its days.
Money is whole Vietnamese dong (VND). Dates are local dates as YYYY-MM-DD. Times are 24-hour HH:mm.
${
  access === "write"
    ? `Add a day before you add stops or stays on that date.
A list field, such as links, replaces the whole list.
This server cannot delete a whole trip. Tell the user to delete it in the app.`
    : "This connection can only read trips."
}`
}

const time = z.string().regex(TIME_PATTERN).describe("24-hour time as HH:mm")
const name = z.string().min(1).max(MAX_NAME_LENGTH)
const note = z
  .string()
  .max(MAX_NOTE_LENGTH)
  .describe("Plain text. An empty string removes the note.")
const vnd = z.number().int().min(0).describe("Whole Vietnamese dong (VND)")
const transport = z
  .enum(TRANSPORTS)
  .describe("How the traveler gets here from the previous place")
const coordinates = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .describe(
    "Map pin. Send it only when you know the exact place. Null removes it."
  )
const link = z.object({
  url: z.string().describe("Full URL that starts with https://"),
  label: z.string().max(MAX_NAME_LENGTH).optional(),
  emoji: z
    .string()
    .optional()
    .describe("One emoji. Without it, the app shows an icon for the site."),
})
const links = z
  .array(link)
  .describe(
    "Replaces the whole list. Send the existing links too, or the app removes them."
  )
const tripId = z.string().describe("Trip ID from list_trips")
const stopId = z.string().describe("Stop ID from get_trip")
const stayId = z.string().describe("Stay ID from get_trip")

const stopFields = {
  location: z
    .string()
    .optional()
    .describe(
      "Address or place name as text. Changed text without coordinates removes the old pin."
    ),
  coordinates: coordinates.nullable().optional(),
  mapsUrl: z
    .string()
    .optional()
    .describe(
      "Google Maps link to the exact place, for directions. An empty string removes it."
    ),
  transport: transport.nullable().optional(),
  cost: vnd.nullable().optional(),
  note: note.optional(),
  links: links.optional(),
}

const stayFields = {
  location: z
    .string()
    .optional()
    .describe("Address as text. An empty string removes it."),
  coordinates: coordinates.nullable().optional(),
  note: note.optional(),
  links: links.optional(),
}

const leg = z
  .object({
    transport: transport.nullable().optional(),
    date: date.nullable().optional(),
    time: time.nullable().optional(),
    links: z.array(link).max(5).optional(),
  })
  .describe(
    "Only the fields that you send change. Null removes a field. Date and time are local to the place where the leg ends."
  )

export function registerTripTools(
  server: McpServer,
  ctx: ActionCtx,
  userId: Id<"users">,
  access: McpAccess,
  run: RunTool
) {
  server.registerTool(
    "list_trips",
    {
      description: "List the user's trips with their dates and counts",
      annotations: readOnly,
    },
    async () =>
      run("list_trips", {}, () =>
        ctx.runQuery(internal.mcp.trips.listTrips, { userId })
      )
  )

  server.registerTool(
    "get_trip",
    {
      description:
        "Get one trip with its legs, stays, days, and the stops of each day in visit order",
      inputSchema: { tripId },
      annotations: readOnly,
    },
    async (args) =>
      run("get_trip", args, () =>
        ctx.runQuery(internal.mcp.trips.getTrip, {
          userId,
          tripId: args.tripId as Id<"trips">,
        })
      )
  )

  if (access !== "write") return

  server.registerTool(
    "create_trip",
    {
      description:
        "Create a trip. With startDate and endDate, it also adds one day for each date in the range.",
      inputSchema: {
        name,
        startDate: date.optional(),
        endDate: date.optional(),
      },
      annotations: additive,
    },
    async (args) =>
      run("create_trip", args, () =>
        ctx.runMutation(internal.mcp.trips.createTripWithDays, {
          userId,
          ...args,
        })
      )
  )

  server.registerTool(
    "update_trip",
    {
      description:
        "Change trip fields. Only the fields that you send change. The summary is Markdown for the whole trip plan.",
      inputSchema: {
        tripId,
        name: name.optional(),
        note: note.optional(),
        summary: z
          .string()
          .optional()
          .describe("Markdown. An empty string removes it."),
        links: links.optional(),
        food: links
          .optional()
          .describe("Food places to try, as links. Replaces the whole list."),
        arrival: leg.optional().describe("How the traveler gets to the trip"),
        departure: leg.optional().describe("How the traveler gets home"),
      },
      annotations: edit,
    },
    async ({ tripId, ...args }) =>
      run("update_trip", { tripId, ...args }, () =>
        ctx.runMutation(internal.mcp.trips.updateTripFields, {
          userId,
          id: tripId as Id<"trips">,
          ...args,
        })
      )
  )

  server.registerTool(
    "add_days",
    {
      description: "Add days to a trip. Each date can have one day only.",
      inputSchema: { tripId, dates: z.array(date).min(1) },
      annotations: additive,
    },
    async (args) =>
      run("add_days", args, () =>
        ctx.runMutation(internal.mcp.trips.addDays, {
          userId,
          tripId: args.tripId as Id<"trips">,
          dates: args.dates,
        })
      )
  )

  server.registerTool(
    "update_day",
    {
      description:
        "Change a day, found by its date. newDate moves the day and its stops to another date.",
      inputSchema: {
        tripId,
        date,
        newDate: date.optional(),
        note: note.optional(),
        links: links.optional(),
        budget: vnd
          .nullable()
          .optional()
          .describe("Planned spend for the day in whole VND. Null removes it."),
      },
      annotations: edit,
    },
    async ({ tripId, ...args }) =>
      run("update_day", { tripId, ...args }, () =>
        ctx.runMutation(internal.mcp.trips.updateDayByDate, {
          userId,
          tripId: tripId as Id<"trips">,
          ...args,
        })
      )
  )

  server.registerTool(
    "add_stops",
    {
      description:
        "Add stops to the end of a day, in the order given. The day must exist. If one stop is not valid, the tool adds none.",
      inputSchema: {
        tripId,
        date,
        stops: z.array(z.object({ name, ...stopFields })).min(1),
      },
      annotations: additive,
    },
    async (args) =>
      run("add_stops", args, async () => ({
        stopIds: await ctx.runMutation(internal.mcp.trips.addStops, {
          userId,
          tripId: args.tripId as Id<"trips">,
          date: args.date,
          stops: args.stops,
        }),
      }))
  )

  server.registerTool(
    "update_stop",
    {
      description:
        "Change a stop. Only the fields that you send change. A date moves the stop to the end of that day.",
      inputSchema: {
        stopId,
        date: date.optional(),
        name: name.optional(),
        ...stopFields,
      },
      annotations: edit,
    },
    async ({ stopId, ...args }) =>
      run("update_stop", { stopId, ...args }, () =>
        ctx.runMutation(internal.mcp.trips.updateStopFields, {
          userId,
          stopId: stopId as Id<"tripStops">,
          ...args,
        })
      )
  )

  server.registerTool(
    "move_stop",
    {
      description:
        "Move a stop to a position in a day of the same trip. Index 0 is the first stop.",
      inputSchema: { stopId, date, index: z.number().int().min(0) },
      annotations: edit,
    },
    async (args) =>
      run("move_stop", args, () =>
        ctx.runMutation(internal.mcp.trips.moveStopToDate, {
          userId,
          stopId: args.stopId as Id<"tripStops">,
          date: args.date,
          index: args.index,
        })
      )
  )

  server.registerTool(
    "add_stay",
    {
      description:
        "Add a stay, such as a hotel. Without dates, it covers every day of the trip, also days added later.",
      inputSchema: {
        tripId,
        name,
        dates: z
          .array(date)
          .optional()
          .describe(
            "The nights at this stay. Each date must be a day of the trip."
          ),
        ...stayFields,
      },
      annotations: additive,
    },
    async (args) =>
      run("add_stay", args, async () => ({
        stayId: await ctx.runMutation(internal.mcp.trips.addStay, {
          userId,
          ...args,
          tripId: args.tripId as Id<"trips">,
        }),
      }))
  )

  server.registerTool(
    "update_stay",
    {
      description: "Change a stay. Only the fields that you send change.",
      inputSchema: {
        stayId,
        name: name.optional(),
        dates: z
          .array(date)
          .nullable()
          .optional()
          .describe("The nights at this stay. Null makes it cover every day."),
        ...stayFields,
      },
      annotations: edit,
    },
    async ({ stayId, ...args }) =>
      run("update_stay", { stayId, ...args }, () =>
        ctx.runMutation(internal.mcp.trips.updateStayFields, {
          userId,
          stayId: stayId as Id<"tripStays">,
          ...args,
        })
      )
  )

  server.registerTool(
    "delete_day",
    {
      description:
        "Delete a day, found by its date, with all of its stops. Stays keep their other days.",
      inputSchema: { tripId, date },
      annotations: destructive,
    },
    async (args) =>
      run("delete_day", args, () =>
        ctx.runMutation(internal.mcp.trips.deleteDayByDate, {
          userId,
          tripId: args.tripId as Id<"trips">,
          date: args.date,
        })
      )
  )

  server.registerTool(
    "delete_stops",
    {
      description:
        "Delete stops. If one ID is not valid, the tool deletes none.",
      inputSchema: { stopIds: z.array(stopId).min(1) },
      annotations: destructive,
    },
    async (args) =>
      run("delete_stops", args, () =>
        ctx.runMutation(internal.mcp.trips.deleteStops, {
          userId,
          stopIds: args.stopIds as Id<"tripStops">[],
        })
      )
  )

  server.registerTool(
    "delete_stay",
    {
      description: "Delete a stay",
      inputSchema: { stayId },
      annotations: destructive,
    },
    async (args) =>
      run("delete_stay", args, () =>
        ctx.runMutation(internal.mcp.trips.deleteStay, {
          userId,
          stayId: args.stayId as Id<"tripStays">,
        })
      )
  )
}
