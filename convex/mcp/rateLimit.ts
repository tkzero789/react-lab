/* Rate limits for the public OAuth endpoints, which anyone on the internet can call */

import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter"
import { components } from "../_generated/api"
import type { ActionCtx } from "../_generated/server"
import { CORS_HEADERS } from "./cors"

const rateLimiter = new RateLimiter(components.rateLimiter, {
  oauthRegister: { kind: "token bucket", rate: 10, period: HOUR, capacity: 5 },
  /* Many IP addresses can still flood the client table, so all registrations share one more limit */
  oauthRegisterGlobal: { kind: "fixed window", rate: 500, period: HOUR },
  oauthAuthorize: {
    kind: "token bucket",
    rate: 30,
    period: MINUTE,
    capacity: 10,
  },
  oauthToken: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 20 },
})

type LimitName = "oauthRegister" | "oauthAuthorize" | "oauthToken"

/* Cloudflare is in front of Convex HTTP actions and sets cf-connecting-ip */
function clientIp(request: Request) {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "unknown"
  )
}

function tooManyRequests(retryAfterMs: number) {
  return Response.json(
    { error: "rate_limited", error_description: "Too many requests" },
    {
      status: 429,
      headers: {
        ...CORS_HEADERS,
        "Retry-After": String(Math.ceil(retryAfterMs / 1000)),
      },
    }
  )
}

/* Null means the request can continue */
export async function rateLimit(
  ctx: ActionCtx,
  request: Request,
  name: LimitName
) {
  const perIp = await rateLimiter.limit(ctx, name, { key: clientIp(request) })
  if (!perIp.ok) return tooManyRequests(perIp.retryAfter)
  if (name === "oauthRegister") {
    const global = await rateLimiter.limit(ctx, "oauthRegisterGlobal")
    if (!global.ok) return tooManyRequests(global.retryAfter)
  }
  return null
}
