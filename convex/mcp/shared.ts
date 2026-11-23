/* Helpers that every MCP tool module shares: auth, annotations, and the call wrapper */

import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js"
import { ConvexError } from "convex/values"
import { z } from "zod"
import type { Id } from "../_generated/dataModel"
import type { McpPermissions } from "../../types/mcp"

export type McpAuth = {
  userId: Id<"users">
  tokenName: string
  permissions: McpPermissions
}

export type RunTool = (
  tool: string,
  args: unknown,
  work: () => Promise<unknown>
) => Promise<CallToolResult>

/* The log keeps the start of the arguments only, because a summary can be long */
const MAX_LOGGED_ARGS = 2000

export const readOnly = { readOnlyHint: true, openWorldHint: false }
export const additive = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
}
export const edit = { ...additive, idempotentHint: true }
/* Clients such as Claude ask the user before they call a destructive tool */
export const destructive = {
  ...additive,
  destructiveHint: true,
  idempotentHint: true,
}

export const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe("Local date as YYYY-MM-DD")

export function createRunner(auth: McpAuth): RunTool {
  return async (tool, args, work) => {
    const started = Date.now()
    const entry = {
      tool,
      token: auth.tokenName,
      args: JSON.stringify(args).slice(0, MAX_LOGGED_ARGS),
    }
    try {
      const result = await work()
      console.log("mcp", { ...entry, ok: true, ms: Date.now() - started })
      return {
        content: [
          { type: "text", text: JSON.stringify(result ?? { ok: true }) },
        ],
      }
    } catch (error) {
      console.error("mcp", { ...entry, ok: false, error: String(error) })
      /* A ConvexError has a message for the user. Other errors can hold internal details. */
      const message =
        error instanceof ConvexError
          ? String(error.data)
          : "Server error. Check that each ID comes from a list or get tool."
      return { isError: true, content: [{ type: "text", text: message }] }
    }
  }
}
