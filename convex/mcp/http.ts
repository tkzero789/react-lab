/* MCP endpoint that lets an AI agent read and edit React Lab apps with an OAuth or personal bearer token */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
import { internal } from "../_generated/api"
import { httpAction, type ActionCtx } from "../_generated/server"
import { hashSecret } from "./crypto"
import { OAUTH_SCOPE, oauthUrls } from "./oauth"
import { CORS_HEADERS } from "./cors"
import { financeInstructions, registerFinanceTools } from "./financeTools"
import { createRunner, type McpAuth } from "./shared"
import { registerTripTools, tripInstructions } from "./tripTools"

/* The resource_metadata link starts the OAuth sign-in in the client (RFC 9728) */
function unauthorized() {
  return Response.json(
    { error: "invalid_token", error_description: "Sign in to connect" },
    {
      status: 401,
      headers: {
        ...CORS_HEADERS,
        "WWW-Authenticate": `Bearer resource_metadata="${oauthUrls().resourceMetadata}", scope="${OAUTH_SCOPE}"`,
      },
    }
  )
}

function withCors(response: Response) {
  const headers = new Headers(response.headers)
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value)
  }
  return new Response(response.body, { status: response.status, headers })
}

/* The server reads the permissions on each request, so a change in the app applies to the next call */
function buildServer(ctx: ActionCtx, auth: McpAuth) {
  const { userId, permissions } = auth
  const run = createRunner(auth)
  const sections = [
    `React Lab is the user's personal app. The user chooses what this connection can read or write in React Lab Settings, under Agents. A tool that is missing is turned off there.`,
  ]
  if (permissions.trips) sections.push(tripInstructions(permissions.trips))
  if (permissions.finance) {
    sections.push(financeInstructions(permissions.finance))
  }
  if (!permissions.trips && !permissions.finance) {
    sections.push(
      "This connection has no access. Tell the user to turn on an app in React Lab Settings, under Agents, and then start a new chat."
    )
  }

  const server = new McpServer(
    { name: "react-lab", version: "1.1.0" },
    { instructions: sections.join("\n\n") }
  )
  if (permissions.trips) {
    registerTripTools(server, ctx, userId, permissions.trips, run)
  }
  if (permissions.finance) {
    registerFinanceTools(server, ctx, userId, permissions.finance, run)
  }
  return server
}

/* Each request gets a new server and transport. An HTTP action keeps no state between requests, so the endpoint has no MCP session. */
export const handleMcp = httpAction(async (ctx, request) => {
  const token = request.headers
    .get("Authorization")
    ?.match(/^Bearer\s+(\S+)$/i)?.[1]
  if (!token) return unauthorized()
  const auth = await ctx.runMutation(internal.mcp.tokens.authenticate, {
    tokenHash: await hashSecret(token),
  })
  if (!auth) return unauthorized()

  const server = buildServer(ctx, auth)

  /* JSON responses because SSE needs keep-alive timers that outlive a short HTTP action */
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  await server.connect(transport)
  return withCors(await transport.handleRequest(request))
})

/* The endpoint has no SSE stream and no session, so the MCP spec asks for 405 on GET and DELETE */
export const rejectMcpMethod = httpAction(
  async () =>
    new Response(null, {
      status: 405,
      headers: { ...CORS_HEADERS, Allow: "POST" },
    })
)
