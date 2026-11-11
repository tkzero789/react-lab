/* Server proxy to the Vietmap place API. It keeps the API key off the client. */

import type { NextRequest } from "next/server"
import { isAuthenticated } from "@/lib/auth-server"

const VIETMAP_URL = "https://maps.vietmap.vn/api"

/* Pass only known parameters, so a caller cannot use the key for other Vietmap APIs */
const ALLOWED_PARAMS: Record<string, string[]> = {
  autocomplete: ["text", "focus"],
  place: ["refid"],
  reverse: ["lat", "lng"],
}

/* Show the administrative units of the 2025 reform, with no district level */
const NEW_UNITS = "1"

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/vietmap/[endpoint]">
) {
  const { endpoint } = await ctx.params
  const allowed = ALLOWED_PARAMS[endpoint]
  if (!allowed) return Response.json({ error: "Not found" }, { status: 404 })

  /* The key has a quota, so only signed-in users can spend it */
  if (!(await isAuthenticated())) {
    return Response.json({ error: "Sign in to search places" }, { status: 401 })
  }

  const apiKey = process.env.VIETMAP_API
  if (!apiKey) {
    return Response.json(
      { error: "Place search is not set up" },
      { status: 500 }
    )
  }

  const params = new URLSearchParams({
    apikey: apiKey,
    display_type: NEW_UNITS,
  })
  for (const name of allowed) {
    const value = request.nextUrl.searchParams.get(name)
    if (value) params.set(name, value)
  }

  const response = await fetch(`${VIETMAP_URL}/${endpoint}/v4?${params}`)
  if (!response.ok) {
    return Response.json(
      { error: `Vietmap error ${response.status}` },
      { status: 502 }
    )
  }

  /* An address seldom changes. The browser cache saves quota when the same search repeats. */
  return Response.json(await response.json(), {
    headers: { "Cache-Control": "private, max-age=86400" },
  })
}
