/* Scheduled jobs */

import { cronJobs } from "convex/server"
import { internal } from "./_generated/api"

const crons = cronJobs()

crons.interval(
  "delete expired OAuth requests, tokens, and unused clients",
  { hours: 1 },
  internal.mcp.oauth.cleanup,
  {}
)

export default crons
