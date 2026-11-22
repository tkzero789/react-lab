/* MCP bearer tokens: create, list, and revoke them from the CLI, and check them on each request */

import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "../_generated/server"
import { MAX_NAME_LENGTH } from "../../types/trip"

/* A prefix lets secret scanners and people recognize a leaked token */
const TOKEN_PREFIX = "rlab_"

/* A write on each request makes requests conflict, so the time updates at most once in this interval */
const LAST_USED_INTERVAL_MS = 60 * 60 * 1000

export async function hashToken(token: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  )
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

function generateToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const base64 = btoa(String.fromCharCode(...bytes))
  return (
    TOKEN_PREFIX +
    base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
  )
}

/* An action, because a query or a mutation gets seeded randomness that is not safe for a secret */
export const create = internalAction({
  args: { email: v.string(), name: v.string() },
  handler: async (ctx, { email, name }) => {
    const token = generateToken()
    await ctx.runMutation(internal.mcp.tokens.insert, {
      email,
      name,
      tokenHash: await hashToken(token),
    })
    return {
      token,
      warning: "Copy the token now. The server keeps only its hash.",
    }
  },
})

export const insert = internalMutation({
  args: { email: v.string(), name: v.string(), tokenHash: v.string() },
  handler: async (ctx, { email, name, tokenHash }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique()
    if (!user) throw new ConvexError(`No user has the email ${email}`)

    const label = name.trim()
    if (!label || label.length > MAX_NAME_LENGTH) {
      throw new ConvexError(
        `A token name must be 1 to ${MAX_NAME_LENGTH} characters`
      )
    }
    const tokens = await ctx.db
      .query("mcpTokens")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect()
    if (tokens.some((token) => token.name === label && !token.revokedAt)) {
      throw new ConvexError(`An active token already has the name ${label}`)
    }

    await ctx.db.insert("mcpTokens", {
      userId: user._id,
      name: label,
      tokenHash,
    })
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

/* Null means the token is unknown or revoked */
export const authenticate = internalMutation({
  args: { tokenHash: v.string() },
  handler: async (ctx, { tokenHash }) => {
    const token = await ctx.db
      .query("mcpTokens")
      .withIndex("by_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique()
    if (!token || token.revokedAt) return null

    const now = Date.now()
    if (!token.lastUsedAt || now - token.lastUsedAt > LAST_USED_INTERVAL_MS) {
      await ctx.db.patch(token._id, { lastUsedAt: now })
    }
    return { userId: token.userId, tokenName: token.name }
  },
})
