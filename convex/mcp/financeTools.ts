/* MCP tools for the finance app. The descriptions are the only docs that the agent reads. */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"
import { internal } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import type { ActionCtx } from "../_generated/server"
import { MAX_NAME_LENGTH, MAX_NOTE_LENGTH } from "../../types/finance"
import type { McpAccess } from "../../types/mcp"
import {
  additive,
  date,
  destructive,
  edit,
  readOnly,
  type RunTool,
} from "./shared"

export function financeInstructions(access: McpAccess) {
  return `Finance: track income, expenses, and monthly budgets in the React Lab finance app.
Money is US dollars as whole cents: $12.50 is 1250.
An expense has a payment method (credit, debit, or cash) and an optional budget. Income has neither.
${
  access === "write"
    ? "Call list_budgets to get budget IDs before you assign an expense to a budget."
    : "This connection can only read finance data."
}`
}

const cents = z
  .number()
  .int()
  .min(1)
  .describe("Amount in US cents as a positive whole number. $12.50 is 1250.")
const note = z
  .string()
  .max(MAX_NOTE_LENGTH)
  .describe("Plain text, such as the shop name. An empty string removes it.")
const paymentMethod = z.enum(["credit", "debit", "cash"])
const budgetId = z.string().describe("Budget ID from list_budgets")
const transactionId = z
  .string()
  .describe("Transaction ID from list_transactions")
const budgetName = z.string().min(1).max(MAX_NAME_LENGTH)
const monthlyLimit = cents.describe(
  "Monthly spend limit in US cents. $500 is 50000."
)

const newTransaction = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("expense"),
    amountCents: cents,
    date,
    note: note.optional(),
    paymentMethod,
    budgetId: budgetId.optional(),
  }),
  z.object({
    type: z.literal("income"),
    amountCents: cents,
    date,
    note: note.optional(),
  }),
])

export function registerFinanceTools(
  server: McpServer,
  ctx: ActionCtx,
  userId: Id<"users">,
  access: McpAccess,
  run: RunTool
) {
  server.registerTool(
    "list_budgets",
    {
      description: "List the user's budgets with their monthly limits",
      annotations: readOnly,
    },
    async () =>
      run("list_budgets", {}, () =>
        ctx.runQuery(internal.mcp.finance.listBudgets, { userId })
      )
  )

  server.registerTool(
    "list_transactions",
    {
      description:
        "List transactions from one date to another, both included, newest first. truncated is true when the range has more rows than the result.",
      inputSchema: { from: date, to: date },
      annotations: readOnly,
    },
    async (args) =>
      run("list_transactions", args, () =>
        ctx.runQuery(internal.mcp.finance.listTransactions, {
          userId,
          ...args,
        })
      )
  )

  if (access !== "write") return

  server.registerTool(
    "add_transactions",
    {
      description:
        "Add income or expense transactions. If one is not valid, the tool adds none.",
      inputSchema: { transactions: z.array(newTransaction).min(1) },
      annotations: additive,
    },
    async (args) =>
      run("add_transactions", args, async () => ({
        transactionIds: await ctx.runMutation(
          internal.mcp.finance.addTransactions,
          {
            userId,
            transactions: args.transactions.map((transaction) =>
              transaction.type === "expense"
                ? {
                    ...transaction,
                    budgetId: transaction.budgetId as Id<"budgets"> | undefined,
                  }
                : transaction
            ),
          }
        ),
      }))
  )

  server.registerTool(
    "update_transaction",
    {
      description:
        "Change a transaction. Only the fields that you send change. A change to income removes the payment method and budget. A change to expense needs a paymentMethod.",
      inputSchema: {
        transactionId,
        type: z.enum(["expense", "income"]).optional(),
        amountCents: cents.optional(),
        date: date.optional(),
        note: note.optional(),
        paymentMethod: paymentMethod.optional(),
        budgetId: budgetId
          .nullable()
          .optional()
          .describe("Budget ID from list_budgets. Null removes the budget."),
      },
      annotations: edit,
    },
    async ({ transactionId, budgetId, ...args }) =>
      run("update_transaction", { transactionId, budgetId, ...args }, () =>
        ctx.runMutation(internal.mcp.finance.updateTransactionFields, {
          userId,
          id: transactionId as Id<"transactions">,
          budgetId: budgetId as Id<"budgets"> | null | undefined,
          ...args,
        })
      )
  )

  server.registerTool(
    "delete_transactions",
    {
      description:
        "Delete transactions. If one ID is not valid, the tool deletes none.",
      inputSchema: { transactionIds: z.array(transactionId).min(1) },
      annotations: destructive,
    },
    async (args) =>
      run("delete_transactions", args, () =>
        ctx.runMutation(internal.mcp.finance.deleteTransactions, {
          userId,
          ids: args.transactionIds as Id<"transactions">[],
        })
      )
  )

  server.registerTool(
    "create_budget",
    {
      description: "Create a budget. Each budget needs a unique name.",
      inputSchema: {
        name: budgetName,
        monthlyLimitCents: monthlyLimit.optional(),
      },
      annotations: additive,
    },
    async (args) =>
      run("create_budget", args, async () => ({
        budgetId: await ctx.runMutation(internal.mcp.finance.addBudget, {
          userId,
          ...args,
        }),
      }))
  )

  server.registerTool(
    "update_budget",
    {
      description: "Change a budget. Only the fields that you send change.",
      inputSchema: {
        budgetId,
        name: budgetName.optional(),
        monthlyLimitCents: monthlyLimit
          .nullable()
          .optional()
          .describe("Monthly spend limit in US cents. Null removes the limit."),
      },
      annotations: edit,
    },
    async ({ budgetId, ...args }) =>
      run("update_budget", { budgetId, ...args }, () =>
        ctx.runMutation(internal.mcp.finance.updateBudgetFields, {
          userId,
          id: budgetId as Id<"budgets">,
          ...args,
        })
      )
  )

  server.registerTool(
    "delete_budget",
    {
      description:
        "Delete a budget in every month. Its expenses move to moveTo, or have no budget without it.",
      inputSchema: {
        budgetId,
        moveTo: budgetId
          .optional()
          .describe("Budget ID from list_budgets that gets the expenses"),
      },
      annotations: destructive,
    },
    async (args) =>
      run("delete_budget", args, () =>
        ctx.runMutation(internal.mcp.finance.removeBudget, {
          userId,
          id: args.budgetId as Id<"budgets">,
          moveTo: args.moveTo as Id<"budgets"> | undefined,
        })
      )
  )
}
