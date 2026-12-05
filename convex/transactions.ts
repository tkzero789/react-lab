/* Expense, refund, income, and transfer transactions for the finance app */

import { ConvexError, v, type Infer } from "convex/values"
import type { Id } from "./_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import { getOwnAccount } from "./accounts"
import { getOwnBudget } from "./budgets"
import {
  expenseInput,
  incomeInput,
  refundInput,
  transferInput,
  type linkInput,
} from "./schema"
import { cleanLinks } from "./urls"
import { getCurrentUserId } from "./users"
import {
  MAX_EXTERNAL_ID_LENGTH,
  MAX_MERCHANT_LENGTH,
  MAX_NOTE_LENGTH,
} from "../types/finance"

const MONTH_PATTERN = /^\d{4}-\d{2}$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export const transactionInput = v.union(
  expenseInput,
  refundInput,
  incomeInput,
  transferInput
)

export type TransactionInput = Infer<typeof transactionInput>

/* Accept any link, so a legacy link with no label or an emoji gets the stored shape */
export function toTransactionLink({ url, label }: Infer<typeof linkInput>) {
  return { url, label: label ?? "" }
}

function cleanText(value: string | undefined, max: number, field: string) {
  const text = value?.trim() || undefined
  if (text && text.length > max) {
    throw new ConvexError(`${field} must be ${max} characters or less`)
  }
  return text
}

async function cleanTransaction(
  ctx: MutationCtx,
  userId: Id<"users">,
  input: TransactionInput
) {
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new ConvexError("Amount must be more than zero")
  }
  if (!DATE_PATTERN.test(input.date)) {
    throw new ConvexError("Date must use the yyyy-MM-dd format")
  }

  if (input.accountId) await getOwnAccount(ctx, userId, input.accountId)
  if (input.type === "transfer" && input.toAccountId) {
    if (input.toAccountId === input.accountId) {
      throw new ConvexError("A transfer needs two different accounts")
    }
    await getOwnAccount(ctx, userId, input.toAccountId)
  }
  if ((input.type === "expense" || input.type === "refund") && input.budgetId) {
    await getOwnBudget(ctx, userId, input.budgetId)
  }

  const links = cleanLinks(input.links ?? []).map(toTransactionLink)
  return {
    ...input,
    merchant: cleanText(input.merchant, MAX_MERCHANT_LENGTH, "Merchant"),
    note: cleanText(input.note, MAX_NOTE_LENGTH, "Note"),
    links: links.length > 0 ? links : undefined,
    userId,
  }
}

export async function getOwnTransaction(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"transactions">
) {
  const transaction = await ctx.db.get(id)
  if (!transaction || transaction.userId !== userId) {
    throw new ConvexError("Transaction not found")
  }
  return transaction
}

export async function findByExternalId(
  ctx: QueryCtx,
  userId: Id<"users">,
  externalId: string
) {
  return await ctx.db
    .query("transactions")
    .withIndex("by_user_and_external_id", (q) =>
      q.eq("userId", userId).eq("externalId", externalId)
    )
    .first()
}

export async function listTransactions(
  ctx: QueryCtx,
  userId: Id<"users">,
  from: string,
  to: string,
  limit?: number
) {
  const query = ctx.db
    .query("transactions")
    .withIndex("by_user_and_date", (q) =>
      q.eq("userId", userId).gte("date", from).lte("date", to)
    )
    .order("desc")
  return limit === undefined ? await query.collect() : await query.take(limit)
}

/* Returns null when a transaction with the same external ID exists, so an import can run again */
export async function addTransaction(
  ctx: MutationCtx,
  userId: Id<"users">,
  input: TransactionInput,
  externalId?: string
) {
  const cleanId = cleanText(externalId, MAX_EXTERNAL_ID_LENGTH, "External ID")
  if (cleanId && (await findByExternalId(ctx, userId, cleanId))) return null
  return await ctx.db.insert("transactions", {
    ...(await cleanTransaction(ctx, userId, input)),
    externalId: cleanId,
  })
}

/* Replace, not patch, so a change of type removes the fields of the old type. The external ID stays, because the form does not show it. */
export async function replaceTransaction(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"transactions">,
  input: TransactionInput
) {
  const current = await getOwnTransaction(ctx, userId, id)
  await ctx.db.replace(id, {
    ...(await cleanTransaction(ctx, userId, input)),
    externalId: current.externalId,
  })
}

export async function deleteTransactions(
  ctx: MutationCtx,
  userId: Id<"users">,
  ids: Id<"transactions">[]
) {
  for (const id of ids) {
    await getOwnTransaction(ctx, userId, id)
    await ctx.db.delete(id)
  }
}

export const listByMonth = query({
  args: { month: v.string() },
  handler: async (ctx, { month }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    if (!MONTH_PATTERN.test(month)) {
      throw new ConvexError("Month must use the yyyy-MM format")
    }

    /* Dates are yyyy-MM-dd strings, so every day of the month sorts inside this range */
    return await listTransactions(ctx, userId, `${month}-01`, `${month}-31`)
  },
})

export const add = mutation({
  args: { transaction: transactionInput },
  handler: async (ctx, { transaction }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")

    return await addTransaction(ctx, userId, transaction)
  },
})

export const update = mutation({
  args: { id: v.id("transactions"), transaction: transactionInput },
  handler: async (ctx, { id, transaction }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    await replaceTransaction(ctx, userId, id, transaction)
  },
})

export const remove = mutation({
  args: { ids: v.array(v.id("transactions")) },
  handler: async (ctx, { ids }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")

    await deleteTransactions(ctx, userId, ids)
  },
})

export const setBudget = mutation({
  args: {
    ids: v.array(v.id("transactions")),
    /* Omit to unassign */
    budgetId: v.optional(v.id("budgets")),
  },
  handler: async (ctx, { ids, budgetId }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    if (budgetId) await getOwnBudget(ctx, userId, budgetId)

    for (const id of ids) {
      const transaction = await getOwnTransaction(ctx, userId, id)
      if (transaction.type !== "expense" && transaction.type !== "refund") {
        throw new ConvexError("Only an expense or a refund can have a budget")
      }
      await ctx.db.patch(id, { budgetId })
    }
  },
})
