/* Markdown export of a whole trip, for a paste into an LLM or a note */

import { formatLongDay, formatRange, formatDay } from "./dates"
import { linkLabel } from "../../lib/links"
import { formatVnd, sumCosts } from "./money"
import { coversDay, formatStayDays } from "./stays"
import { TRANSPORT_INFO } from "./transport"
import type { Link, TripDetail, TripLeg } from "../types"

/* Markdown, not JSON, because an LLM reads it with fewer tokens and a person can check it before the paste */
export function tripToMarkdown(trip: TripDetail, provinces: string[]) {
  const stops = trip.days.flatMap((day) => day.stops)
  const budgetDays = trip.days.filter((day) => day.budget !== undefined)
  const range = formatRange(
    trip.days[0]?.date ?? null,
    trip.days.at(-1)?.date ?? null
  )

  const out: string[] = [`# ${trip.name}`, ""]
  out.push(
    ...bullets([
      ["Dates", range && `${range} (${plural(trip.days.length, "day")})`],
      ["Stops", String(stops.length)],
      ["Spent", formatVnd(sumCosts(stops))],
      [
        "Budget",
        budgetDays.length > 0
          ? formatVnd(
              budgetDays.reduce((sum, day) => sum + (day.budget ?? 0), 0)
            )
          : null,
      ],
      ["Provinces", provinces.join(", ") || null],
    ]),
    ""
  )

  if (trip.note) out.push("## Note", "", trip.note, "")
  if (trip.links.length > 0)
    out.push("## Links", "", ...linkLines(trip.links), "")

  if (trip.arrival || trip.departure) {
    out.push("## Travel", "")
    if (trip.arrival) out.push(...legLines("Arrival", "Arrives", trip.arrival))
    if (trip.departure) {
      out.push(...legLines("Departure", "Leaves", trip.departure))
    }
  }

  if (trip.stays.length > 0) {
    out.push("## Stays", "")
    for (const stay of trip.stays) {
      out.push(
        `### ${stay.name}`,
        "",
        ...bullets([
          ["Location", stay.location ?? null],
          ["Days", formatStayDays(stay.dayIds, trip.days)],
          ["Note", stay.note ?? null],
        ]),
        ...nestedLinks(stay.links),
        ""
      )
    }
  }

  if (trip.food.length > 0) {
    out.push("## Food", "", ...linkLines(trip.food), "")
  }

  if (trip.days.length > 0) out.push("## Itinerary", "")
  trip.days.forEach((day, index) => {
    const spent = sumCosts(day.stops)
    const stays = trip.stays.filter((stay) => coversDay(stay, day._id))
    out.push(
      `### Day ${index + 1}: ${formatLongDay(day.date)}`,
      "",
      ...bullets([
        ["Budget", day.budget !== undefined ? formatVnd(day.budget) : null],
        ["Spent", spent > 0 ? formatVnd(spent) : null],
        ["Stay", stays.map((stay) => stay.name).join(", ") || null],
        ["Note", day.note ?? null],
      ]),
      ...nestedLinks(day.links),
      ""
    )

    if (day.stops.length === 0) {
      out.push("No stops planned.", "")
      return
    }
    day.stops.forEach((stop, stopIndex) => {
      const transport = stop.transport
        ? TRANSPORT_INFO[stop.transport].label
        : null
      out.push(
        `${stopIndex + 1}. **${stop.name}**${stop.location ? `: ${stop.location}` : ""}`,
        ...bullets(
          [
            ["Getting here", transport],
            ["Cost", stop.cost ? formatVnd(stop.cost) : null],
            ["Map", stop.mapsUrl ?? null],
            ["Note", stop.note ?? null],
            [
              "Attachments",
              stop.files.length > 0 ? plural(stop.files.length, "file") : null,
            ],
          ],
          "   "
        ),
        ...nestedLinks(stop.links, "   ")
      )
    })
    out.push("")
  })

  return out.join("\n").trim() + "\n"
}

function legLines(title: string, timeLabel: string, leg: TripLeg) {
  const when = [leg.date ? formatDay(leg.date) : null, leg.time]
    .filter(Boolean)
    .join(" at ")
  return [
    `### ${title}`,
    "",
    ...bullets([
      ["By", leg.transport ? TRANSPORT_INFO[leg.transport].label : null],
      [timeLabel, when || null],
    ]),
    ...nestedLinks(leg.links),
    "",
  ]
}

/* An empty value drops the row, so the export has no "Not set" noise */
function bullets(rows: [string, string | null][], indent = "") {
  return rows.flatMap(([label, value]) =>
    value ? [`${indent}- ${label}: ${indentLines(value, `${indent}  `)}`] : []
  )
}

function nestedLinks(links: Link[], indent = "") {
  if (links.length === 0) return []
  return [
    `${indent}- Links:`,
    ...linkLines(links).map((line) => `${indent}  ${line}`),
  ]
}

function linkLines(links: Link[]) {
  return links.map((link) => `- [${linkLabel(link)}](${link.url})`)
}

/* A multiline note must stay inside its list item */
function indentLines(text: string, indent: string) {
  return text.trim().replace(/\n/g, `\n${indent}`)
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}
