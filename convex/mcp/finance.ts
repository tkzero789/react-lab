/* Finance functions for the MCP tools. They take partial changes and use the same checks as the app. */

import { ConvexError, v } from "convex/values"
import { internalMutation, internalQuery } from "../_generated/server"
import {
  createBudget,
  deleteBudget,
  getOwnBudget,
  listBudgets as listUserBudgets,
  updateBudget,
} from "../budgets"
import {
  addTransaction,
  deleteTransactions as deleteUserTransactions,
  getOwnTransaction,
  listTransactions as listUserTransactions,
  replaceTransaction,
  transactionInput,
} from "../transactions"

/* A long date range can hold many rows, and the agent gets the result in its context */
const MAX_LISTED_TRANSACTIONS = 500
const MAX_ADDED_TRANSACTIONS = 100

const paymentMethodInput = v.union(
  v.literal("credit"),
  v.literal("debit"),
  v.literal("cash")
)

export const listBudgets = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const budgets = await listUserBudgets(ctx, userId)
    return budgets.map((budget) => ({
      id: budget._id,
      name: budget.name,
      monthlyLimitCents: budget.monthlyLimitCents ?? null,
    }))
  },
})

export const listTransactions = internalQuery({
  args: { userId: v.id("users"), from: v.string(), to: v.string() },
  handler: async (ctx, { userId, from, to }) => {
    if (from > to) throw new ConvexError("from must be on or before to")
    /* One more row than the limit shows that the list is not complete */
    const rows = await listUserTransactions(
      ctx,
      userId,
      from,
      to,
      MAX_LISTED_TRANSACTIONS + 1
    )
    return {
      transactions: rows.slice(0, MAX_LISTED_TRANSACTIONS).map((row) => ({
        id: row._id,
        type: row.type,
        date: row.date,
        amountCents: row.amountCents,
        note: row.note ?? null,
        ...(row.type === "expense" && {
          paymentMethod: row.paymentMethod,
          budgetId: row.budgetId ?? null,
        }),
      })),
      truncated: rows.length > MAX_LISTED_TRANSACTIONS,
    }
  },
})

/* One mutation for the whole list, so a failed transaction adds none of them */
export const addTransactions = internalMutation({
  args: { userId: v.id("users"), transactions: v.array(transactionInput) },
  handler: async (ctx, { userId, transactions }) => {
    if (transactions.length > MAX_ADDED_TRANSACTIONS) {
      throw new ConvexError(
        `Add up to ${MAX_ADDED_TRANSACTIONS} transactions in one call`
      )
    }
    const ids = []
    for (const transaction of transactions) {
      ids.push(await addTransaction(ctx, userId, transaction))
    }
    return ids
  },
})

/* The app replaces a transaction, so this merges the changes into the stored fields first */
export const updateTransactionFields = internalMutation({
  args: {
    userId: v.id("users"),
    id: v.id("transactions"),
    type: v.optional(v.union(v.literal("expense"), v.literal("income"))),
    amountCents: v.optional(v.number()),
    date: v.optional(v.string()),
    note: v.optional(v.string()),
    paymentMethod: v.optional(paymentMethodInput),
    budgetId: v.optional(v.union(v.id("budgets"), v.null())),
  },
  handler: async (ctx, { userId, id, ...changes }) => {
    const current = await getOwnTransaction(ctx, userId, id)
    const base = {
      amountCents: changes.amountCents ?? current.amountCents,
      date: changes.date ?? current.date,
      note: changes.note ?? current.note,
    }
    const type = changes.type ?? current.type
    if (type === "income") {
      if (changes.paymentMethod || changes.budgetId) {
        throw new ConvexError("Income has no payment method or budget")
      }
      await replaceTransaction(ctx, userId, id, { ...base, type })
      return
    }

    const currentExpense = current.type === "expense" ? current : undefined
    const paymentMethod = changes.paymentMethod ?? currentExpense?.paymentMethod
    if (!paymentMethod) {
      throw new ConvexError("An expense needs a paymentMethod")
    }
    const budgetId =
      changes.budgetId === null
        ? undefined
        : (changes.budgetId ?? currentExpense?.budgetId)
    await replaceTransaction(ctx, userId, id, {
      ...base,
      type,
      paymentMethod,
      budgetId,
    })
  },
})

export const deleteTransactions = internalMutation({
  args: { userId: v.id("users"), ids: v.array(v.id("transactions")) },
  handler: async (ctx, { userId, ids }) => {
    await deleteUserTransactions(ctx, userId, [...new Set(ids)])
  },
})

export const addBudget = internalMutation({
  args: {
    userId: v.id("users"),
    name: v.string(),
    monthlyLimitCents: v.optional(v.number()),
  },
  handler: async (ctx, { userId, ...args }) => {
    return await createBudget(ctx, userId, args)
  },
})

export const updateBudgetFields = internalMutation({
  args: {
    userId: v.id("users"),
    id: v.id("budgets"),
    name: v.optional(v.string()),
    monthlyLimitCents: v.optional(v.union(v.number(), v.null())),
  },
  handler: async (ctx, { userId, id, name, monthlyLimitCents }) => {
    const current = await getOwnBudget(ctx, userId, id)
    await updateBudget(ctx, userId, id, {
      name: name ?? current.name,
      monthlyLimitCents:
        monthlyLimitCents === null
          ? undefined
          : (monthlyLimitCents ?? current.monthlyLimitCents),
    })
  },
})

export const removeBudget = internalMutation({
  args: {
    userId: v.id("users"),
    id: v.id("budgets"),
    moveTo: v.optional(v.id("budgets")),
  },
  handler: async (ctx, { userId, id, moveTo }) => {
    await deleteBudget(ctx, userId, id, moveTo)
  },
})
