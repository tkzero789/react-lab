/* MCP bearer tokens: create, list, and revoke them from the app or the CLI, and check them on each request */

import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  action,
  internalAction,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type MutationCtx,
} from "../_generated/server"
import { mcpPermissionsInput } from "../schema"
import { requireUserId } from "../trips"
import { getCurrentUserId } from "../users"
import {
  DEFAULT_MCP_PERMISSIONS,
  MAX_MCP_TOKEN_NAME_LENGTH,
  MAX_MCP_TOKENS,
  type McpPermissions,
} from "../../types/mcp"
import { hashSecret, randomSecret } from "./crypto"

/* A write on each request makes requests conflict, so the time updates at most once in this interval */
export const LAST_USED_INTERVAL_MS = 60 * 60 * 1000

async function generateToken() {
  const token = randomSecret("rlab_")
  return { token, tokenHash: await hashSecret(token) }
}

async function insertToken(
  ctx: MutationCtx,
  userId: Id<"users">,
  name: string,
  tokenHash: string,
  permissions: McpPermissions
) {
  const label = name.trim()
  if (!label || label.length > MAX_MCP_TOKEN_NAME_LENGTH) {
    throw new ConvexError(
      `A token name must be 1 to ${MAX_MCP_TOKEN_NAME_LENGTH} characters`
    )
  }
  const active = (
    await ctx.db
      .query("mcpTokens")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
  ).filter((token) => !token.revokedAt)
  if (active.length >= MAX_MCP_TOKENS) {
    throw new ConvexError(`You can have up to ${MAX_MCP_TOKENS} tokens`)
  }
  if (active.some((token) => token.name === label)) {
    throw new ConvexError(`A token already has the name ${label}`)
  }

  await ctx.db.insert("mcpTokens", {
    userId,
    name: label,
    tokenHash,
    permissions,
  })
}

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []

    const tokens = await ctx.db
      .query("mcpTokens")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect()
    return tokens
      .filter((token) => !token.revokedAt)
      .map((token) => ({
        _id: token._id,
        name: token.name,
        permissions: token.permissions,
        createdAt: token._creationTime,
        lastUsedAt: token.lastUsedAt ?? null,
      }))
  },
})

/* The token is in the response only. The server keeps its hash. */
export const createMine = action({
  args: { name: v.string(), permissions: mcpPermissionsInput },
  handler: async (ctx, { name, permissions }) => {
    if (!(await ctx.auth.getUserIdentity())) {
      throw new ConvexError("Not authenticated")
    }
    const { token, tokenHash } = await generateToken()
    await ctx.runMutation(internal.mcp.tokens.insertMine, {
      name,
      tokenHash,
      permissions,
    })
    return token
  },
})

/* The action passes its auth to this mutation, so the token belongs to the signed-in user */
export const insertMine = internalMutation({
  args: {
    name: v.string(),
    tokenHash: v.string(),
    permissions: mcpPermissionsInput,
  },
  handler: async (ctx, { name, tokenHash, permissions }) => {
    const userId = await requireUserId(ctx)
    await insertToken(ctx, userId, name, tokenHash, permissions)
  },
})

async function getOwnToken(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"mcpTokens">
): Promise<Doc<"mcpTokens">> {
  const token = await ctx.db.get(id)
  if (!token || token.userId !== userId || token.revokedAt) {
    throw new ConvexError("Token not found")
  }
  return token
}

export const setPermissionsMine = mutation({
  args: { id: v.id("mcpTokens"), permissions: mcpPermissionsInput },
  handler: async (ctx, { id, permissions }) => {
    await getOwnToken(ctx, await requireUserId(ctx), id)
    await ctx.db.patch(id, { permissions })
  },
})

export const revokeMine = mutation({
  args: { id: v.id("mcpTokens") },
  handler: async (ctx, { id }) => {
    await getOwnToken(ctx, await requireUserId(ctx), id)
    await ctx.db.patch(id, { revokedAt: Date.now() })
  },
})

export const create = internalAction({
  args: {
    email: v.string(),
    name: v.string(),
    permissions: v.optional(mcpPermissionsInput),
  },
  handler: async (ctx, { email, name, permissions }) => {
    const { token, tokenHash } = await generateToken()
    await ctx.runMutation(internal.mcp.tokens.insert, {
      email,
      name,
      tokenHash,
      permissions: permissions ?? DEFAULT_MCP_PERMISSIONS,
    })
    return {
      token,
      warning: "Copy the token now. The server keeps only its hash.",
    }
  },
})

export const insert = internalMutation({
  args: {
    email: v.string(),
    name: v.string(),
    tokenHash: v.string(),
    permissions: mcpPermissionsInput,
  },
  handler: async (ctx, { email, name, tokenHash, permissions }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique()
    if (!user) throw new ConvexError(`No user has the email ${email}`)
    await insertToken(ctx, user._id, name, tokenHash, permissions)
  },
})

export const list = internalQuery({
  args: {},
  handler: async (ctx) => {
    const tokens = await ctx.db.query("mcpTokens").take(100)
    return await Promise.all(
      tokens.map(async (token) => ({
        id: token._id,
        name: token.name,
        email: (await ctx.db.get(token.userId))?.email ?? null,
        createdAt: new Date(token._creationTime).toISOString(),
        permissions: token.permissions,
        lastUsedAt: token.lastUsedAt
          ? new Date(token.lastUsedAt).toISOString()
          : null,
        revoked: token.revokedAt !== undefined,
      }))
    )
  },
})

export const revoke = internalMutation({
  args: { id: v.id("mcpTokens") },
  handler: async (ctx, { id }) => {
    const token = await ctx.db.get(id)
    if (!token) throw new ConvexError("Token not found")
    if (!token.revokedAt) await ctx.db.patch(id, { revokedAt: Date.now() })
  },
})

/* Accepts a personal token or an OAuth access token. Null means the token is unknown, expired, or revoked. */
export const authenticate = internalMutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, { tokenHash }) => {
    const now = Date.now()
    const isStale = (lastUsedAt?: number) =>
      !lastUsedAt || now - lastUsedAt > LAST_USED_INTERVAL_MS

    const token = await ctx.db
      .query("mcpTokens")
      .withIndex("by_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique()
    if (token) {
      if (token.revokedAt) return null
      if (isStale(token.lastUsedAt)) {
        await ctx.db.patch(token._id, { lastUsedAt: now })
      }
      return {
        userId: token.userId,
        tokenName: token.name,
        permissions: token.permissions,
      }
    }

    const access = await ctx.db
      .query("oauthTokens")
      .withIndex("by_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique()
    if (!access || access.kind !== "access" || access.expiresAt <= now) {
      return null
    }
    const grant = await ctx.db.get(access.grantId)
    if (!grant || grant.revokedAt) return null
    if (isStale(grant.lastUsedAt)) {
      await ctx.db.patch(grant._id, { lastUsedAt: now })
    }
    return {
      userId: grant.userId,
      tokenName: `oauth:${grant.clientName}`,
      permissions: grant.permissions,
    }
  },
})
