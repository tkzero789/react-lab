/* MCP endpoint that lets an AI agent read and edit trips with an OAuth or personal bearer token */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js"
import { internal } from "../_generated/api"
import { httpAction } from "../_generated/server"
import { hashSecret } from "./crypto"
import { OAUTH_SCOPE, oauthUrls } from "./oauth"
import { CORS_HEADERS } from "./oauthHttp"
import { registerTripTools, SERVER_INSTRUCTIONS } from "./tools"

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

  const server = new McpServer(
    { name: "react-lab-trips", version: "1.0.0" },
    { instructions: SERVER_INSTRUCTIONS }
  )
  registerTripTools(server, ctx, auth)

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
