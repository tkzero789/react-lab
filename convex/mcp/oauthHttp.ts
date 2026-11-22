/* OAuth HTTP endpoints that MCP clients use to find the server, register, and get tokens */

import { internal } from "../_generated/api"
import { httpAction } from "../_generated/server"
import { MAX_MCP_TOKEN_NAME_LENGTH } from "../../types/mcp"
import { hashSecret, pkceChallenge, randomSecret } from "./crypto"
import {
  ACCESS_TOKEN_TTL_S,
  isLoopback,
  matchesRedirectUri,
  OAUTH_SCOPE,
  oauthUrls,
  redirectWith,
} from "./oauth"

const MAX_REDIRECT_URIS = 10

/* Browser clients, such as MCP Inspector, call these endpoints from another origin. The endpoints use bearer tokens, not cookies, so any origin is safe. */
export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
  "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id",
}

function json(body: unknown, status = 200, headers: HeadersInit = {}) {
  return Response.json(body, {
    status,
    headers: { ...CORS_HEADERS, ...headers },
  })
}

function oauthError(
  error: string,
  description: string,
  status = 400,
  headers: HeadersInit = {}
) {
  return json({ error, error_description: description }, status, {
    "Cache-Control": "no-store",
    ...headers,
  })
}

/* Before the redirect URI is known, an error goes to the browser, not to the client */
function errorPage(message: string) {
  return new Response(`Cannot connect the app. ${message}`, {
    status: 400,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}

/* A script URI in a redirect can run code in the browser of the user */
function isAllowedRedirectUri(value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.hash) return false
  if (url.protocol === "https:") return true
  if (url.protocol === "http:") return isLoopback(url)
  const blocked = [
    "javascript:",
    "data:",
    "file:",
    "vbscript:",
    "blob:",
    "about:",
  ]
  return !blocked.includes(url.protocol)
}

export const preflight = httpAction(
  async () => new Response(null, { status: 204, headers: CORS_HEADERS })
)

export const protectedResourceMetadata = httpAction(async () => {
  const { issuer, resource } = oauthUrls()
  return json({
    resource,
    authorization_servers: [issuer],
    scopes_supported: [OAUTH_SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "React Lab trips",
  })
})

export const authorizationServerMetadata = httpAction(async () => {
  const { issuer } = oauthUrls()
  return json({
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    registration_endpoint: `${issuer}/oauth/register`,
    scopes_supported: [OAUTH_SCOPE],
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: [
      "none",
      "client_secret_basic",
      "client_secret_post",
    ],
    authorization_response_iss_parameter_supported: true,
  })
})

/* RFC 7591 dynamic client registration. Claude and ChatGPT register themselves here before the first sign-in. */
export const register = httpAction(async (ctx, request) => {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return oauthError("invalid_client_metadata", "The body must be JSON")
  }
  if (typeof body !== "object" || body === null) {
    return oauthError("invalid_client_metadata", "The body must be an object")
  }
  const metadata = body as Record<string, unknown>

  const redirectUris = metadata.redirect_uris
  if (
    !Array.isArray(redirectUris) ||
    redirectUris.length === 0 ||
    redirectUris.length > MAX_REDIRECT_URIS ||
    !redirectUris.every(
      (uri) => typeof uri === "string" && isAllowedRedirectUri(uri)
    )
  ) {
    return oauthError(
      "invalid_redirect_uri",
      `Send 1 to ${MAX_REDIRECT_URIS} redirect_uris. Each must be https, a loopback http URI, or an app scheme.`
    )
  }

  /* RFC 7591 makes client_secret_basic the default */
  const authMethod =
    metadata.token_endpoint_auth_method ?? "client_secret_basic"
  if (
    authMethod !== "none" &&
    authMethod !== "client_secret_basic" &&
    authMethod !== "client_secret_post"
  ) {
    return oauthError(
      "invalid_client_metadata",
      "token_endpoint_auth_method must be none, client_secret_basic, or client_secret_post"
    )
  }
  const grantTypes = metadata.grant_types
  if (
    grantTypes !== undefined &&
    (!Array.isArray(grantTypes) ||
      !grantTypes.every(
        (type) => type === "authorization_code" || type === "refresh_token"
      ))
  ) {
    return oauthError(
      "invalid_client_metadata",
      "Only the authorization_code and refresh_token grant types are supported"
    )
  }

  const rawName =
    typeof metadata.client_name === "string" ? metadata.client_name.trim() : ""
  const name = rawName.slice(0, MAX_MCP_TOKEN_NAME_LENGTH) || "MCP client"
  const clientId = randomSecret("rlab_client_")
  const secret =
    authMethod === "none" ? undefined : randomSecret("rlab_secret_")

  await ctx.runMutation(internal.mcp.oauth.createClient, {
    clientId,
    name,
    redirectUris: redirectUris as string[],
    authMethod,
    secretHash: secret ? await hashSecret(secret) : undefined,
  })

  return json(
    {
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: name,
      redirect_uris: redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: authMethod,
      ...(secret && { client_secret: secret, client_secret_expires_at: 0 }),
    },
    201,
    { "Cache-Control": "no-store" }
  )
})

export const authorize = httpAction(async (ctx, request) => {
  const params = new URL(request.url).searchParams
  const clientId = params.get("client_id")
  if (!clientId) return errorPage("The request has no client_id.")
  const client = await ctx.runQuery(internal.mcp.oauth.getClient, { clientId })
  if (!client) return errorPage("The app is not registered. Connect it again.")

  const redirectUri =
    params.get("redirect_uri") ??
    (client.redirectUris.length === 1 ? client.redirectUris[0] : null)
  if (!redirectUri || !matchesRedirectUri(client.redirectUris, redirectUri)) {
    return errorPage("The redirect_uri is not registered for this app.")
  }

  const state = params.get("state") ?? undefined
  const fail = (error: string, description: string) =>
    Response.redirect(
      redirectWith(redirectUri, {
        error,
        error_description: description,
        state,
      }),
      302
    )

  if (params.get("response_type") !== "code") {
    return fail(
      "unsupported_response_type",
      "Only response_type=code is supported"
    )
  }
  const codeChallenge = params.get("code_challenge")
  if (!codeChallenge || params.get("code_challenge_method") !== "S256") {
    return fail(
      "invalid_request",
      "PKCE with code_challenge_method=S256 is required"
    )
  }
  const scopes = (params.get("scope") ?? OAUTH_SCOPE).split(" ").filter(Boolean)
  if (scopes.some((scope) => scope !== OAUTH_SCOPE)) {
    return fail("invalid_scope", `The only scope is ${OAUTH_SCOPE}`)
  }
  /* RFC 8707: a token for another resource must not work here, so the server refuses to make one */
  const resource = params.get("resource")
  if (resource && resource.replace(/\/$/, "") !== oauthUrls().resource) {
    return fail("invalid_target", "Unknown resource")
  }

  const requestKey = randomSecret("")
  await ctx.runMutation(internal.mcp.oauth.createRequest, {
    requestKey,
    clientId: client._id,
    redirectUri,
    state,
    codeChallenge,
    scope: OAUTH_SCOPE,
  })
  const consent = new URL("/oauth/consent", process.env.SITE_URL!)
  consent.searchParams.set("request", requestKey)
  return Response.redirect(consent.toString(), 302)
})

/* The client sends its secret in a Basic header or in the form. A public client sends only its ID. */
function readClientCredentials(request: Request, form: URLSearchParams) {
  const header = request.headers.get("Authorization")
  if (header?.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice("Basic ".length))
      const separator = decoded.indexOf(":")
      return {
        clientId: decodeURIComponent(decoded.slice(0, separator)),
        secret: decodeURIComponent(decoded.slice(separator + 1)),
      }
    } catch {
      return null
    }
  }
  const clientId = form.get("client_id")
  if (!clientId) return null
  return { clientId, secret: form.get("client_secret") ?? undefined }
}

export const token = httpAction(async (ctx, request) => {
  const form = new URLSearchParams(await request.text())
  const credentials = readClientCredentials(request, form)
  const client = credentials
    ? await ctx.runQuery(internal.mcp.oauth.getClient, {
        clientId: credentials.clientId,
      })
    : null
  const isSecretValid =
    client?.authMethod === "none" ||
    (client?.secretHash !== undefined &&
      credentials?.secret !== undefined &&
      (await hashSecret(credentials.secret)) === client.secretHash)
  if (!client || !isSecretValid) {
    return oauthError("invalid_client", "Unknown client or wrong secret", 401, {
      "WWW-Authenticate": 'Basic realm="oauth"',
    })
  }

  const accessToken = randomSecret("rlab_at_")
  const refreshToken = randomSecret("rlab_rt_")
  const accessHash = await hashSecret(accessToken)
  const refreshHash = await hashSecret(refreshToken)
  const grantType = form.get("grant_type")

  let result
  if (grantType === "authorization_code") {
    const code = form.get("code")
    const redirectUri = form.get("redirect_uri")
    const verifier = form.get("code_verifier")
    if (!code || !redirectUri || !verifier) {
      return oauthError(
        "invalid_request",
        "Send code, redirect_uri, and code_verifier"
      )
    }
    result = await ctx.runMutation(internal.mcp.oauth.exchangeCode, {
      clientId: client._id,
      codeHash: await hashSecret(code),
      redirectUri,
      codeChallenge: await pkceChallenge(verifier),
      accessHash,
      refreshHash,
    })
  } else if (grantType === "refresh_token") {
    const oldRefresh = form.get("refresh_token")
    if (!oldRefresh) {
      return oauthError("invalid_request", "Send refresh_token")
    }
    result = await ctx.runMutation(internal.mcp.oauth.refresh, {
      clientId: client._id,
      refreshHash: await hashSecret(oldRefresh),
      newAccessHash: accessHash,
      newRefreshHash: refreshHash,
    })
  } else {
    return oauthError(
      "unsupported_grant_type",
      "Use authorization_code or refresh_token"
    )
  }

  if (!result.ok) return oauthError(result.error, result.description)
  return json(
    {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: ACCESS_TOKEN_TTL_S,
      refresh_token: refreshToken,
      scope: result.scope,
    },
    200,
    { "Cache-Control": "no-store", Pragma: "no-cache" }
  )
})
