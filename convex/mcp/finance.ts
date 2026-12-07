/* Finance functions for the MCP tools. They take partial changes and use the same checks as the app. */

import { ConvexError, v } from "convex/values"
import { internalMutation, internalQuery } from "../_generated/server"
import {
  accountFields,
  createAccount,
  deleteAccount,
  getOwnAccount,
  listAccounts as listUserAccounts,
  updateAccount,
} from "../accounts"
import {
  createBudget,
  deleteBudget,
  getOwnBudget,
  listBudgets as listUserBudgets,
  updateBudget,
} from "../budgets"
import { transactionLinkInput } from "../schema"
import {
  addTransaction,
  deleteTransactions as deleteUserTransactions,
  getOwnTransaction,
  listTransactions as listUserTransactions,
  replaceTransaction,
  toTransactionLink,
  transactionInput,
  type TransactionInput,
} from "../transactions"

/* A long date range can hold many rows, and the agent gets the result in its context */
const MAX_LISTED_TRANSACTIONS = 500
const MAX_ADDED_TRANSACTIONS = 100

export const listBudgets = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const budgets = await listUserBudgets(ctx, userId)
    return budgets.map((budget) => ({
      id: budget._id,
      name: budget.name,
      monthlyLimitCents: budget.monthlyLimitCents ?? null,
      icon: budget.icon ?? null,
      color: budget.color ?? null,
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
        merchant: row.merchant ?? null,
        note: row.note ?? null,
        links: (row.links ?? []).map(toTransactionLink),
        accountId: row.accountId ?? null,
        externalId: row.externalId ?? null,
        ...((row.type === "expense" || row.type === "refund") && {
          budgetId: row.budgetId ?? null,
        }),
        ...(row.type === "transfer" && {
          toAccountId: row.toAccountId ?? null,
        }),
      })),
      truncated: rows.length > MAX_LISTED_TRANSACTIONS,
    }
  },
})

/* One mutation for the whole list, so a failed transaction adds none of them */
export const addTransactions = internalMutation({
  args: {
    userId: v.id("users"),
    transactions: v.array(
      v.object({
        transaction: transactionInput,
        externalId: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, { userId, transactions }) => {
    if (transactions.length > MAX_ADDED_TRANSACTIONS) {
      throw new ConvexError(
        `Add up to ${MAX_ADDED_TRANSACTIONS} transactions in one call`
      )
    }
    const ids = []
    const skippedExternalIds = []
    for (const { transaction, externalId } of transactions) {
      const id = await addTransaction(ctx, userId, transaction, {
        externalId,
      })
      if (id) ids.push(id)
      else if (externalId) skippedExternalIds.push(externalId)
    }
    return { transactionIds: ids, skippedExternalIds }
  },
})

/* Null removes an optional field. A missing field keeps the saved value. */
function merge<T>(change: T | null | undefined, current: T | undefined) {
  return change === null ? undefined : (change ?? current)
}

/* The app replaces a transaction, so this merges the changes into the stored fields first */
export const updateTransactionFields = internalMutation({
  args: {
    userId: v.id("users"),
    id: v.id("transactions"),
    type: v.optional(
      v.union(
        v.literal("expense"),
        v.literal("refund"),
        v.literal("income"),
        v.literal("transfer")
      )
    ),
    amountCents: v.optional(v.number()),
    date: v.optional(v.string()),
    merchant: v.optional(v.string()),
    note: v.optional(v.string()),
    links: v.optional(v.array(transactionLinkInput)),
    accountId: v.optional(v.union(v.id("accounts"), v.null())),
    budgetId: v.optional(v.union(v.id("budgets"), v.null())),
    toAccountId: v.optional(v.union(v.id("accounts"), v.null())),
  },
  handler: async (ctx, { userId, id, ...changes }) => {
    const current = await getOwnTransaction(ctx, userId, id)
    const type = changes.type ?? current.type
    const base = {
      amountCents: changes.amountCents ?? current.amountCents,
      date: changes.date ?? current.date,
      merchant: changes.merchant ?? current.merchant,
      note: changes.note ?? current.note,
      links: changes.links ?? current.links?.map(toTransactionLink),
      accountId: merge(changes.accountId, current.accountId),
    }
    const currentBudgetId =
      current.type === "expense" || current.type === "refund"
        ? current.budgetId
        : undefined
    const currentToAccountId =
      current.type === "transfer" ? current.toAccountId : undefined

    if ((type === "income" || type === "transfer") && changes.budgetId) {
      throw new ConvexError("Only an expense or a refund can have a budget")
    }
    if (type !== "transfer" && changes.toAccountId) {
      throw new ConvexError("Only a transfer can have a toAccountId")
    }

    let input: TransactionInput
    if (type === "expense" || type === "refund") {
      input = {
        ...base,
        type,
        budgetId: merge(changes.budgetId, currentBudgetId),
      }
    } else if (type === "transfer") {
      input = {
        ...base,
        type,
        toAccountId: merge(changes.toAccountId, currentToAccountId),
      }
    } else {
      input = { ...base, type }
    }
    await replaceTransaction(ctx, userId, id, input)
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
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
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
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
  },
  handler: async (
    ctx,
    { userId, id, name, monthlyLimitCents, icon, color }
  ) => {
    const current = await getOwnBudget(ctx, userId, id)
    await updateBudget(ctx, userId, id, {
      name: name ?? current.name,
      icon,
      color,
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

export const listAccounts = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const accounts = await listUserAccounts(ctx, userId)
    return accounts.map((account) => ({
      id: account._id,
      name: account.name,
      kind: account.kind,
      last4: account.last4 ?? null,
      issuer: account.issuer ?? null,
      network: account.network ?? null,
      debitCards: account.debitCards ?? [],
      fundingAccountId: account.fundingAccountId ?? null,
    }))
  },
})

export const addAccount = internalMutation({
  args: { userId: v.id("users"), ...accountFields },
  handler: async (ctx, { userId, ...args }) => {
    return await createAccount(ctx, userId, args)
  },
})

export const updateAccountFields = internalMutation({
  args: {
    userId: v.id("users"),
    id: v.id("accounts"),
    name: v.optional(v.string()),
    kind: v.optional(accountFields.kind),
    last4: v.optional(v.union(v.string(), v.null())),
    issuer: accountFields.issuer,
    network: accountFields.network,
    debitCards: accountFields.debitCards,
    fundingAccountId: accountFields.fundingAccountId,
  },
  handler: async (ctx, { userId, id, name, kind, last4, ...options }) => {
    const current = await getOwnAccount(ctx, userId, id)
    await updateAccount(ctx, userId, id, {
      name: name ?? current.name,
      kind: kind ?? current.kind,
      last4: last4 === null ? undefined : (last4 ?? current.last4),
      ...options,
    })
  },
})

export const removeAccount = internalMutation({
  args: {
    userId: v.id("users"),
    id: v.id("accounts"),
    moveTo: v.optional(v.id("accounts")),
  },
  handler: async (ctx, { userId, id, moveTo }) => {
    await deleteAccount(ctx, userId, id, moveTo)
  },
})
