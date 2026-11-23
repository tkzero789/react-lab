/* MCP token limits that the Convex functions and the agent access dialog share */

export const MAX_MCP_TOKENS = 10

export const MAX_MCP_TOKEN_NAME_LENGTH = 40

/* Write includes read, because an agent cannot safely change data that it cannot see */
export type McpAccess = "read" | "write"

export const MCP_APPS = [
  { key: "trips", label: "Trips" },
  { key: "finance", label: "Finance" },
] as const

export type McpApp = (typeof MCP_APPS)[number]["key"]

/* A missing app has no access, so a new app is off for every existing connection */
export type McpPermissions = Partial<Record<McpApp, McpAccess>>

/* A new connection can read every app. The user turns on write on purpose. */
export const DEFAULT_MCP_PERMISSIONS: McpPermissions = {
  trips: "read",
  finance: "read",
}
