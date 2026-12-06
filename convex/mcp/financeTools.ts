/* MCP tools for the finance app. The descriptions are the only docs that the agent reads. */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"
import { internal } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import type { ActionCtx } from "../_generated/server"
import {
  ACCOUNT_ISSUERS,
  BUDGET_ICONS,
  LAST4_PATTERN,
  MAX_DEBIT_CARDS,
  MAX_EXTERNAL_ID_LENGTH,
  MAX_MERCHANT_LENGTH,
  MAX_NAME_LENGTH,
  MAX_NOTE_LENGTH,
  PAYMENT_NETWORKS,
} from "../../types/finance"
import { MAX_LINK_LABEL_LENGTH, MAX_LINKS } from "../../types/links"
import { TINTS } from "../../types/tint"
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
  return `Finance: track spending, income, and monthly budgets in the React Lab finance app.
Money is US dollars as whole cents: $12.50 is 1250.
A transaction has a type:
- expense: money out. It can have a budget, such as Groceries.
- refund: money back for an expense. It subtracts from the spend of its budget.
- income: money in, such as a salary.
- transfer: money between two accounts of the user, such as a credit card payment. It is not spend or income.
An account is a card, a bank account, cash, or a wallet such as PayPal. A debit card of a bank account is in the debitCards of that account: use the bank account for its transactions. accountId is the account that pays, gets the money, or sends the transfer. Leave it out when the source does not show the account.
merchant is the shop or payer only, such as "Amazon.com". Put order details, such as an order number, in the note.
links holds source links, such as the receipt email. A list field, such as links, replaces the whole list.
${
  access === "write"
    ? `Call list_budgets and list_accounts to get IDs before you add transactions. Create an account when the user names a card that is not in the list and is not a debit card of a listed bank account. A new card or bank account needs its last 4 digits: when the source does not show them, ask the user, or leave accountId out.
When you import from a source such as email, send externalId with the message ID. The tool skips a transaction with an externalId that it added before, so an import can run again.`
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
  .describe(
    "Plain text details, such as the items or an order number. An empty string removes it."
  )
const merchant = z
  .string()
  .max(MAX_MERCHANT_LENGTH)
  .describe(
    'The shop or payer only, such as "Amazon.com" or "Costco #1262". An empty string removes it.'
  )
const link = z.object({
  url: z.string().url(),
  label: z
    .string()
    .max(MAX_LINK_LABEL_LENGTH)
    .default("")
    .describe('Short label, such as "Receipt email"'),
})
const links = z
  .array(link)
  .max(MAX_LINKS)
  .describe(
    "Source links, such as the receipt email. Replaces the whole list. Send the existing links too, or the app removes them."
  )
const budgetId = z.string().describe("Budget ID from list_budgets")
const accountId = z.string().describe("Account ID from list_accounts")
const accountKind = z
  .enum(["credit", "debit", "bank", "cash", "wallet"])
  .describe("Credit card, debit card, bank account, cash, or wallet")
const accountIssuer = z
  .enum(ACCOUNT_ISSUERS)
  .describe(
    "The bank of a card or bank account, or paypal for a wallet. Cash has none."
  )
const paymentNetwork = z
  .enum(PAYMENT_NETWORKS)
  .describe("The network of a credit or debit card")
const fundingAccountId = z
  .string()
  .describe(
    "Only for a wallet: the credit card, debit card, or bank account from list_accounts that the wallet charges"
  )
const last4 = z
  .string()
  .regex(LAST4_PATTERN)
  .describe(
    "Last 4 digits of the card or account number. A credit card, debit card, or bank account needs them. Cash and a wallet have none."
  )
const debitCards = z
  .array(
    z.object({
      last4: z
        .string()
        .regex(LAST4_PATTERN)
        .describe("Last 4 digits of the card number"),
      network: paymentNetwork.optional(),
    })
  )
  .max(MAX_DEBIT_CARDS)
  .describe(
    "Only for a bank account: the debit cards that draw from it. Replaces the whole list. Send the existing cards too, or the app removes them."
  )
const transactionId = z
  .string()
  .describe("Transaction ID from list_transactions")
const budgetName = z.string().min(1).max(MAX_NAME_LENGTH)
const accountName = z
  .string()
  .min(1)
  .max(MAX_NAME_LENGTH)
  .describe(
    'Card or account name without the digits, such as "Chase Sapphire Preferred"'
  )
const monthlyLimit = cents.describe(
  "Monthly spend limit in US cents. $500 is 50000."
)
const budgetIcon = z
  .enum(BUDGET_ICONS)
  .describe("Lucide icon name that fits the budget, such as shopping-cart")
const budgetColor = z
  .enum(TINTS)
  .describe("Color of the budget icon. Give each budget a different color.")

const transactionBase = {
  amountCents: cents,
  date,
  merchant: merchant.optional(),
  note: note.optional(),
  links: links.optional(),
  accountId: accountId.optional(),
  externalId: z
    .string()
    .min(1)
    .max(MAX_EXTERNAL_ID_LENGTH)
    .optional()
    .describe(
      "ID from the source, such as the Gmail message ID. The tool skips a transaction with an externalId that it added before."
    ),
}

const newTransaction = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("expense"),
    ...transactionBase,
    budgetId: budgetId.optional(),
  }),
  z.object({
    type: z.literal("refund"),
    ...transactionBase,
    budgetId: budgetId.optional(),
  }),
  z.object({ type: z.literal("income"), ...transactionBase }),
  z.object({
    type: z.literal("transfer"),
    ...transactionBase,
    accountId: accountId
      .optional()
      .describe("Account ID from list_accounts that sends the money"),
    toAccountId: accountId.describe(
      "Account ID from list_accounts that gets the money, such as the credit card that the user pays"
    ),
  }),
])

/* The MCP input has string IDs. Convex checks each ID again when the mutation runs. */
function toTransactionInput({
  externalId,
  ...transaction
}: z.infer<typeof newTransaction>) {
  const accountId = transaction.accountId as Id<"accounts"> | undefined
  if (transaction.type === "expense" || transaction.type === "refund") {
    return {
      externalId,
      transaction: {
        ...transaction,
        accountId,
        budgetId: transaction.budgetId as Id<"budgets"> | undefined,
      },
    }
  }
  if (transaction.type === "transfer") {
    return {
      externalId,
      transaction: {
        ...transaction,
        accountId,
        toAccountId: transaction.toAccountId as Id<"accounts">,
      },
    }
  }
  return { externalId, transaction: { ...transaction, accountId } }
}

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
      description:
        "List the user's budgets with their monthly limits, icons, and colors",
      annotations: readOnly,
    },
    async () =>
      run("list_budgets", {}, () =>
        ctx.runQuery(internal.mcp.finance.listBudgets, { userId })
      )
  )

  server.registerTool(
    "list_accounts",
    {
      description:
        "List the user's cards, bank accounts, cash, and wallets, with the last 4 digits, the bank, the card network, and the debit cards of each bank account",
      annotations: readOnly,
    },
    async () =>
      run("list_accounts", {}, () =>
        ctx.runQuery(internal.mcp.finance.listAccounts, { userId })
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
        "Add transactions. If one is not valid, the tool adds none. skippedExternalIds lists the externalIds that exist, so the tool did not add them again.",
      inputSchema: { transactions: z.array(newTransaction).min(1) },
      annotations: additive,
    },
    async (args) =>
      run("add_transactions", args, () =>
        ctx.runMutation(internal.mcp.finance.addTransactions, {
          userId,
          transactions: args.transactions.map(toTransactionInput),
        })
      )
  )

  server.registerTool(
    "update_transaction",
    {
      description:
        "Change a transaction. Only the fields that you send change. A change of type removes the fields that the new type does not have, such as the budget of an expense that becomes a transfer.",
      inputSchema: {
        transactionId,
        type: z.enum(["expense", "refund", "income", "transfer"]).optional(),
        amountCents: cents.optional(),
        date: date.optional(),
        merchant: merchant.optional(),
        note: note.optional(),
        links: links.optional(),
        accountId: accountId
          .nullable()
          .optional()
          .describe("Account ID from list_accounts. Null removes the account."),
        budgetId: budgetId
          .nullable()
          .optional()
          .describe(
            "Budget ID from list_budgets, for an expense or a refund. Null removes the budget."
          ),
        toAccountId: accountId
          .nullable()
          .optional()
          .describe(
            "Account ID from list_accounts that gets a transfer. Null removes it."
          ),
      },
      annotations: edit,
    },
    async ({ transactionId, accountId, budgetId, toAccountId, ...args }) =>
      run(
        "update_transaction",
        { transactionId, accountId, budgetId, toAccountId, ...args },
        () =>
          ctx.runMutation(internal.mcp.finance.updateTransactionFields, {
            userId,
            id: transactionId as Id<"transactions">,
            accountId: accountId as Id<"accounts"> | null | undefined,
            budgetId: budgetId as Id<"budgets"> | null | undefined,
            toAccountId: toAccountId as Id<"accounts"> | null | undefined,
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
        icon: budgetIcon.optional(),
        color: budgetColor.optional(),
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
        icon: budgetIcon.optional(),
        color: budgetColor.optional(),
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

  server.registerTool(
    "create_account",
    {
      description:
        "Create a card, bank account, cash account, or wallet. A card or bank account needs last4. The name and the last 4 digits together must be unique.",
      inputSchema: {
        name: accountName,
        kind: accountKind,
        last4: last4.optional(),
        issuer: accountIssuer.optional(),
        network: paymentNetwork.optional(),
        debitCards: debitCards.optional(),
        fundingAccountId: fundingAccountId.optional(),
      },
      annotations: additive,
    },
    async ({ fundingAccountId, ...args }) =>
      run("create_account", { fundingAccountId, ...args }, async () => ({
        accountId: await ctx.runMutation(internal.mcp.finance.addAccount, {
          userId,
          ...args,
          fundingAccountId: fundingAccountId as Id<"accounts"> | undefined,
        }),
      }))
  )

  server.registerTool(
    "update_account",
    {
      description: "Change an account. Only the fields that you send change.",
      inputSchema: {
        accountId,
        name: accountName.optional(),
        kind: accountKind.optional(),
        last4: last4
          .nullable()
          .optional()
          .describe(
            "Last 4 digits. Null removes them, which only cash and a wallet allow."
          ),
        issuer: accountIssuer
          .nullable()
          .optional()
          .describe("The bank, or paypal for a wallet. Null removes it."),
        network: paymentNetwork
          .nullable()
          .optional()
          .describe("The card network. Null removes it."),
        debitCards: debitCards
          .nullable()
          .optional()
          .describe(
            "Only for a bank account: the debit cards that draw from it. Replaces the whole list. Null removes all of them."
          ),
        fundingAccountId: fundingAccountId
          .nullable()
          .optional()
          .describe(
            "Only for a wallet: the account from list_accounts that the wallet charges. Null removes it."
          ),
      },
      annotations: edit,
    },
    async ({ accountId, fundingAccountId, ...args }) =>
      run("update_account", { accountId, fundingAccountId, ...args }, () =>
        ctx.runMutation(internal.mcp.finance.updateAccountFields, {
          userId,
          id: accountId as Id<"accounts">,
          ...args,
          fundingAccountId: fundingAccountId as
            | Id<"accounts">
            | null
            | undefined,
        })
      )
  )

  server.registerTool(
    "delete_account",
    {
      description:
        "Delete an account. Its transactions stay, and move to moveTo, or have no account without it.",
      inputSchema: {
        accountId,
        moveTo: accountId
          .optional()
          .describe("Account ID from list_accounts that gets the transactions"),
      },
      annotations: destructive,
    },
    async (args) =>
      run("delete_account", args, () =>
        ctx.runMutation(internal.mcp.finance.removeAccount, {
          userId,
          id: args.accountId as Id<"accounts">,
          moveTo: args.moveTo as Id<"accounts"> | undefined,
        })
      )
  )
}
