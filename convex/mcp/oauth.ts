/* OAuth 2.1 authorization server for the MCP endpoint: clients, consent, codes, tokens, and grants */

import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from "../_generated/server"
import { mcpPermissionsInput } from "../schema"
import { requireUserId } from "../trips"
import { getCurrentUserId } from "../users"
import { DEFAULT_MCP_PERMISSIONS } from "../../types/mcp"
import { hashSecret, randomSecret } from "./crypto"

export const OAUTH_SCOPE = "trips"

const REQUEST_TTL_MS = 10 * 60 * 1000
/* A code is single use and short, because it travels in a browser URL */
const CODE_TTL_MS = 60 * 1000
export const ACCESS_TOKEN_TTL_S = 60 * 60
const REFRESH_TOKEN_TTL_MS = 60 * 24 * 60 * 60 * 1000
/* A client can send the same refresh token twice after a network error. Only a later reuse shows a stolen token. */
const REFRESH_REUSE_GRACE_MS = 60 * 1000
/* Anyone can register a client, so a client without a grant is deleted after this time */
const UNUSED_CLIENT_TTL_MS = 24 * 60 * 60 * 1000

export function oauthUrls() {
  const issuer = process.env.CONVEX_SITE_URL!
  return {
    issuer,
    resource: `${issuer}/mcp`,
    resourceMetadata: `${issuer}/.well-known/oauth-protected-resource/mcp`,
  }
}

export function isLoopback(url: URL) {
  return ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
}

/* A native app picks a free port for each sign-in, so RFC 8252 asks the server to ignore the port of a loopback URI */
export function matchesRedirectUri(registered: string[], uri: string) {
  if (registered.includes(uri)) return true
  let url: URL
  try {
    url = new URL(uri)
  } catch {
    return false
  }
  if (url.protocol !== "http:" || !isLoopback(url)) return false
  return registered.some((item) => {
    const candidate = new URL(item)
    return (
      candidate.protocol === url.protocol &&
      candidate.hostname === url.hostname &&
      candidate.pathname === url.pathname &&
      candidate.search === url.search
    )
  })
}

export function redirectWith(
  redirectUri: string,
  params: Record<string, string | undefined>
) {
  const url = new URL(redirectUri)
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, value)
  }
  /* RFC 9207 lets the client check which server sent the response */
  url.searchParams.set("iss", oauthUrls().issuer)
  return url.toString()
}

async function revokeGrantTokens(ctx: MutationCtx, grantId: Id<"oauthGrants">) {
  const tokens = await ctx.db
    .query("oauthTokens")
    .withIndex("by_grant", (q) => q.eq("grantId", grantId))
    .collect()
  for (const token of tokens) await ctx.db.delete(token._id)
}

async function insertTokens(
  ctx: MutationCtx,
  grantId: Id<"oauthGrants">,
  hashes: { accessHash: string; refreshHash: string }
) {
  const now = Date.now()
  await ctx.db.insert("oauthTokens", {
    grantId,
    kind: "access",
    tokenHash: hashes.accessHash,
    expiresAt: now + ACCESS_TOKEN_TTL_S * 1000,
  })
  await ctx.db.insert("oauthTokens", {
    grantId,
    kind: "refresh",
    tokenHash: hashes.refreshHash,
    expiresAt: now + REFRESH_TOKEN_TTL_MS,
  })
}

type TokenResult =
  | { ok: true; scope: string }
  | { ok: false; error: string; description: string }

const tokenHashes = { accessHash: v.string(), refreshHash: v.string() }

export const createClient = internalMutation({
  args: {
    clientId: v.string(),
    name: v.string(),
    redirectUris: v.array(v.string()),
    authMethod: v.union(
      v.literal("none"),
      v.literal("client_secret_basic"),
      v.literal("client_secret_post")
    ),
    secretHash: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("oauthClients", args)
  },
})

export const getClient = internalQuery({
  args: { clientId: v.string() },
  handler: async (ctx, { clientId }) => {
    return await ctx.db
      .query("oauthClients")
      .withIndex("by_client_id", (q) => q.eq("clientId", clientId))
      .unique()
  },
})

export const createRequest = internalMutation({
  args: {
    requestKey: v.string(),
    clientId: v.id("oauthClients"),
    redirectUri: v.string(),
    state: v.optional(v.string()),
    codeChallenge: v.string(),
    scope: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("oauthRequests", {
      ...args,
      expiresAt: Date.now() + REQUEST_TTL_MS,
    })
  },
})

async function getPendingRequest(ctx: MutationCtx, requestKey: string) {
  const request = await ctx.db
    .query("oauthRequests")
    .withIndex("by_key", (q) => q.eq("requestKey", requestKey))
    .unique()
  if (!request || request.userId || request.expiresAt <= Date.now()) {
    return null
  }
  return request
}

/* Null tells the consent page that the link expired or was used */
export const getRequest = query({
  args: { requestKey: v.string() },
  handler: async (ctx, { requestKey }) => {
    const request = await ctx.db
      .query("oauthRequests")
      .withIndex("by_key", (q) => q.eq("requestKey", requestKey))
      .unique()
    if (!request || request.userId || request.expiresAt <= Date.now()) {
      return null
    }
    const client = await ctx.db.get(request.clientId)
    if (!client) return null

    /* Claude registers a new client for each connect, so the match uses the app name. A name match only fills in the form. */
    const userId = await getCurrentUserId(ctx)
    const grants = userId
      ? await ctx.db
          .query("oauthGrants")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .order("desc")
          .collect()
      : []
    const previous = grants.find(
      (grant) => !grant.revokedAt && grant.clientName === client.name
    )
    return {
      clientName: client.name,
      redirectHost: new URL(request.redirectUri).host,
      permissions: previous?.permissions ?? DEFAULT_MCP_PERMISSIONS,
    }
  },
})

/* The code is random, so an action makes it. The redirect URL is the only place where the code exists. */
export const approve = action({
  args: { requestKey: v.string(), permissions: mcpPermissionsInput },
  handler: async (ctx, { requestKey, permissions }): Promise<string> => {
    if (!(await ctx.auth.getUserIdentity())) {
      throw new ConvexError("Not authenticated")
    }
    const code = randomSecret("rlab_code_")
    const { redirectUri, state } = await ctx.runMutation(
      internal.mcp.oauth.attachCode,
      { requestKey, codeHash: await hashSecret(code), permissions }
    )
    return redirectWith(redirectUri, { code, state })
  },
})

export const attachCode = internalMutation({
  args: {
    requestKey: v.string(),
    codeHash: v.string(),
    permissions: mcpPermissionsInput,
  },
  handler: async (ctx, { requestKey, codeHash, permissions }) => {
    const userId = await requireUserId(ctx)
    const request = await getPendingRequest(ctx, requestKey)
    if (!request) throw new ConvexError("This link expired or was used")

    await ctx.db.patch(request._id, {
      userId,
      codeHash,
      permissions,
      expiresAt: Date.now() + CODE_TTL_MS,
    })
    return { redirectUri: request.redirectUri, state: request.state }
  },
})

export const deny = mutation({
  args: { requestKey: v.string() },
  handler: async (ctx, { requestKey }) => {
    const request = await getPendingRequest(ctx, requestKey)
    if (!request) throw new ConvexError("This link expired or was used")
    await ctx.db.delete(request._id)
    return redirectWith(request.redirectUri, {
      error: "access_denied",
      error_description: "The user denied access",
      state: request.state,
    })
  },
})

export const exchangeCode = internalMutation({
  args: {
    clientId: v.id("oauthClients"),
    codeHash: v.string(),
    redirectUri: v.string(),
    codeChallenge: v.string(),
    ...tokenHashes,
  },
  handler: async (ctx, args): Promise<TokenResult> => {
    const invalid = (description: string): TokenResult => ({
      ok: false,
      error: "invalid_grant",
      description,
    })
    const request = await ctx.db
      .query("oauthRequests")
      .withIndex("by_code_hash", (q) => q.eq("codeHash", args.codeHash))
      .unique()
    const userId = request?.userId
    if (!request || !userId) return invalid("Unknown code")
    /* A code works once, also when a check below fails */
    await ctx.db.delete(request._id)
    if (request.expiresAt <= Date.now()) return invalid("The code expired")
    if (request.clientId !== args.clientId) {
      return invalid("The code belongs to another client")
    }
    if (request.redirectUri !== args.redirectUri) {
      return invalid("The redirect_uri does not match")
    }
    if (request.codeChallenge !== args.codeChallenge) {
      return invalid("The code_verifier does not match")
    }

    const client = await ctx.db.get(request.clientId)
    if (!client) return invalid("Unknown client")
    const grants = await ctx.db
      .query("oauthGrants")
      .withIndex("by_user_and_client", (q) =>
        q.eq("userId", userId).eq("clientId", client._id)
      )
      .collect()
    const permissions = request.permissions ?? DEFAULT_MCP_PERMISSIONS
    const active = grants.find((grant) => !grant.revokedAt)
    if (active) await ctx.db.patch(active._id, { permissions })
    const grantId =
      active?._id ??
      (await ctx.db.insert("oauthGrants", {
        userId,
        clientId: client._id,
        clientName: client.name,
        scope: request.scope,
        permissions,
      }))
    await insertTokens(ctx, grantId, args)
    return { ok: true, scope: request.scope }
  },
})

export const refresh = internalMutation({
  args: {
    clientId: v.id("oauthClients"),
    refreshHash: v.string(),
    newAccessHash: v.string(),
    newRefreshHash: v.string(),
  },
  handler: async (ctx, args): Promise<TokenResult> => {
    const invalid: TokenResult = {
      ok: false,
      error: "invalid_grant",
      description: "The refresh token is not valid",
    }
    const now = Date.now()
    const token = await ctx.db
      .query("oauthTokens")
      .withIndex("by_hash", (q) => q.eq("tokenHash", args.refreshHash))
      .unique()
    if (!token || token.kind !== "refresh" || token.expiresAt <= now) {
      return invalid
    }
    const grant = await ctx.db.get(token.grantId)
    if (!grant || grant.revokedAt || grant.clientId !== args.clientId) {
      return invalid
    }
    if (token.usedAt) {
      if (now - token.usedAt > REFRESH_REUSE_GRACE_MS) {
        await ctx.db.patch(grant._id, { revokedAt: now })
        await revokeGrantTokens(ctx, grant._id)
      }
      return invalid
    }

    await ctx.db.patch(token._id, { usedAt: now })
    await insertTokens(ctx, grant._id, {
      accessHash: args.newAccessHash,
      refreshHash: args.newRefreshHash,
    })
    return { ok: true, scope: grant.scope }
  },
})

function grantSummary(grant: Doc<"oauthGrants">) {
  return {
    _id: grant._id,
    clientName: grant.clientName,
    permissions: grant.permissions,
    createdAt: grant._creationTime,
    lastUsedAt: grant.lastUsedAt ?? null,
  }
}

export const listGrants = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    const grants = await ctx.db
      .query("oauthGrants")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect()
    return grants.filter((grant) => !grant.revokedAt).map(grantSummary)
  },
})

async function getOwnGrant(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"oauthGrants">
) {
  const grant = await ctx.db.get(id)
  if (!grant || grant.userId !== userId || grant.revokedAt) {
    throw new ConvexError("App not found")
  }
  return grant
}

export const setGrantPermissions = mutation({
  args: { id: v.id("oauthGrants"), permissions: mcpPermissionsInput },
  handler: async (ctx, { id, permissions }) => {
    await getOwnGrant(ctx, await requireUserId(ctx), id)
    await ctx.db.patch(id, { permissions })
  },
})

export const revokeGrant = mutation({
  args: { id: v.id("oauthGrants") },
  handler: async (ctx, { id }) => {
    await getOwnGrant(ctx, await requireUserId(ctx), id)
    await ctx.db.patch(id, { revokedAt: Date.now() })
    await revokeGrantTokens(ctx, id)
  },
})

/* Runs on a cron. Each run deletes a batch, so one run stays inside the mutation limits. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const requests = await ctx.db
      .query("oauthRequests")
      .withIndex("by_expires", (q) => q.lt("expiresAt", now))
      .take(500)
    for (const request of requests) await ctx.db.delete(request._id)

    const tokens = await ctx.db
      .query("oauthTokens")
      .withIndex("by_expires", (q) => q.lt("expiresAt", now))
      .take(500)
    for (const token of tokens) await ctx.db.delete(token._id)

    const clients = await ctx.db
      .query("oauthClients")
      .withIndex("by_creation_time", (q) =>
        q.lt("_creationTime", now - UNUSED_CLIENT_TTL_MS)
      )
      .take(200)
    for (const client of clients) {
      const grant = await ctx.db
        .query("oauthGrants")
        .withIndex("by_client", (q) => q.eq("clientId", client._id))
        .first()
      if (!grant) await ctx.db.delete(client._id)
    }
  },
})
