/* Cards, bank accounts, and cash that finance transactions move money through */

import { ConvexError, v, type Infer } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import { accountKindInput } from "./schema"
import { getCurrentUserId } from "./users"
import { LAST4_PATTERN, MAX_ACCOUNTS, MAX_NAME_LENGTH } from "../types/finance"

export const accountFields = {
  name: v.string(),
  kind: accountKindInput,
  last4: v.optional(v.string()),
}

type AccountArgs = {
  name: string
  kind: Infer<typeof accountKindInput>
  last4?: string
}

export async function getOwnAccount(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"accounts">
) {
  const account = await ctx.db.get(id)
  if (!account || account.userId !== userId) {
    throw new ConvexError("Account not found")
  }
  return account
}

function cleanAccount(args: AccountArgs, otherAccounts: Doc<"accounts">[]) {
  const name = args.name.trim()
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw new ConvexError(
      `Account name must be 1 to ${MAX_NAME_LENGTH} characters`
    )
  }
  const last4 = args.last4?.trim() || undefined
  if (last4 && !LAST4_PATTERN.test(last4)) {
    throw new ConvexError("Last 4 must be 4 digits")
  }
  /* Two cards can share a name, such as two Visa cards, so the last 4 digits are part of the key */
  const isTaken = otherAccounts.some(
    (a) => a.name.toLowerCase() === name.toLowerCase() && a.last4 === last4
  )
  if (isTaken) {
    throw new ConvexError(`You already have an account named ${name}`)
  }
  return { name, kind: args.kind, last4 }
}

export async function listAccounts(ctx: QueryCtx, userId: Id<"users">) {
  return await ctx.db
    .query("accounts")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect()
}

export async function createAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
  args: AccountArgs
) {
  const accounts = await listAccounts(ctx, userId)
  if (accounts.length >= MAX_ACCOUNTS) {
    throw new ConvexError(`You can have up to ${MAX_ACCOUNTS} accounts`)
  }
  return await ctx.db.insert("accounts", {
    ...cleanAccount(args, accounts),
    userId,
  })
}

export async function updateAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"accounts">,
  args: AccountArgs
) {
  await getOwnAccount(ctx, userId, id)
  const otherAccounts = (await listAccounts(ctx, userId)).filter(
    (a) => a._id !== id
  )
  await ctx.db.patch(id, cleanAccount(args, otherAccounts))
}

/* The transactions stay. They point to moveTo, or to no account without it. */
export async function deleteAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"accounts">,
  moveTo?: Id<"accounts">
) {
  await getOwnAccount(ctx, userId, id)
  if (moveTo) {
    if (moveTo === id) {
      throw new ConvexError("Move the transactions to a different account")
    }
    await getOwnAccount(ctx, userId, moveTo)
  }

  const fromRows = await ctx.db
    .query("transactions")
    .withIndex("by_account", (q) => q.eq("accountId", id))
    .collect()
  for (const row of fromRows) {
    /* A transfer cannot go to the account that sends it */
    const accountId =
      row.type === "transfer" && row.toAccountId === moveTo ? undefined : moveTo
    await ctx.db.patch(row._id, { accountId })
  }

  const toRows = await ctx.db
    .query("transactions")
    .withIndex("by_to_account", (q) => q.eq("toAccountId", id))
    .collect()
  for (const row of toRows) {
    const toAccountId = row.accountId === moveTo ? undefined : moveTo
    await ctx.db.patch(row._id, { toAccountId })
  }
  await ctx.db.delete(id)
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    return await listAccounts(ctx, userId)
  },
})

/* Counts every month, because a delete changes the transactions of all months */
export const transactionCount = query({
  args: { id: v.id("accounts") },
  handler: async (ctx, { id }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return 0
    await getOwnAccount(ctx, userId, id)

    const [fromRows, toRows] = await Promise.all([
      ctx.db
        .query("transactions")
        .withIndex("by_account", (q) => q.eq("accountId", id))
        .collect(),
      ctx.db
        .query("transactions")
        .withIndex("by_to_account", (q) => q.eq("toAccountId", id))
        .collect(),
    ])
    return fromRows.length + toRows.length
  },
})

export const create = mutation({
  args: accountFields,
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    return await createAccount(ctx, userId, args)
  },
})

export const update = mutation({
  args: { id: v.id("accounts"), ...accountFields },
  handler: async (ctx, { id, ...args }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    await updateAccount(ctx, userId, id, args)
  },
})

export const remove = mutation({
  args: {
    id: v.id("accounts"),
    /* Omit to leave the transactions without an account */
    moveTo: v.optional(v.id("accounts")),
  },
  handler: async (ctx, { id, moveTo }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    await deleteAccount(ctx, userId, id, moveTo)
  },
})
