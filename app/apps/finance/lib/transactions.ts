/* Types, labels, and totals for finance transactions, budgets, and accounts */

import type { Doc, Id } from "@/convex/_generated/dataModel"
import { formatCents } from "./money"

export type Budget = Doc<"budgets">
export type Account = Doc<"accounts">
export type AccountKind = Account["kind"]
export type Transaction = Doc<"transactions">
export type TransactionType = Transaction["type"]
/* The types that count as spend and can have a budget */
export type Spending = Extract<Transaction, { type: "expense" | "refund" }>

/* Select values must be strings, so this key stands for "no budget" */
export const UNASSIGNED = "unassigned"
export type BudgetKey = Id<"budgets"> | typeof UNASSIGNED

/* Select values must be strings, so this key stands for "no account" */
export const NO_ACCOUNT = "none"
export type AccountKey = Id<"accounts"> | typeof NO_ACCOUNT

/* A filter value that matches every transaction */
export const ALL = "all"
export type BudgetFilter = BudgetKey | typeof ALL

export const TYPE_LABELS: Record<TransactionType, string> = {
  expense: "Expense",
  refund: "Refund",
  income: "Income",
  transfer: "Transfer",
}

export const TRANSACTION_TYPES = Object.keys(TYPE_LABELS) as TransactionType[]

export const ACCOUNT_KIND_LABELS: Record<AccountKind, string> = {
  credit: "Credit card",
  debit: "Debit card",
  bank: "Bank account",
  cash: "Cash",
  wallet: "Wallet",
}

export const ACCOUNT_KINDS = Object.keys(ACCOUNT_KIND_LABELS) as AccountKind[]

export function isSpending(transaction: Transaction): transaction is Spending {
  return transaction.type === "expense" || transaction.type === "refund"
}

/* A refund gives money back, so it counts against its budget */
export function spendCents(transaction: Spending) {
  return transaction.type === "refund"
    ? -transaction.amountCents
    : transaction.amountCents
}

export function getBudgetKey(transaction: Spending): BudgetKey {
  return transaction.budgetId ?? UNASSIGNED
}

export function getBudgetLabel(
  transaction: Transaction,
  budgetNames: Map<Id<"budgets">, string>
) {
  if (!isSpending(transaction)) return TYPE_LABELS[transaction.type]
  if (!transaction.budgetId) return "Unassigned"
  return budgetNames.get(transaction.budgetId) ?? "Unknown"
}

export function formatAccount(account: Account) {
  return account.last4 ? `${account.name} ••${account.last4}` : account.name
}

export function getAccountLabel(
  transaction: Transaction,
  accountNames: Map<Id<"accounts">, string>
) {
  const name = (id: Id<"accounts"> | undefined) =>
    id ? (accountNames.get(id) ?? "Unknown") : "Not shown"
  if (transaction.type === "transfer") {
    return `${name(transaction.accountId)} → ${name(transaction.toAccountId)}`
  }
  return transaction.accountId ? name(transaction.accountId) : null
}

/* The merchant names the row. The note fills in when the merchant is missing. */
export function getTitle(transaction: Transaction) {
  return transaction.merchant ?? transaction.note ?? null
}

/* Money in shows a plus and money out shows a minus, so the list reads as a ledger. A transfer stays inside the user's accounts, so it has no sign. */
export function formatAmount(transaction: Transaction) {
  const cents = formatCents(transaction.amountCents)
  if (transaction.type === "transfer") return cents
  const isIn = transaction.type === "income" || transaction.type === "refund"
  return `${isIn ? "+" : "−"}${cents}`
}

export function getAmountClass(transaction: Transaction) {
  if (transaction.type === "income" || transaction.type === "refund") {
    return "text-success"
  }
  if (transaction.type === "transfer") return "text-muted-foreground"
  return undefined
}

export function formatNet(cents: number) {
  return `${cents < 0 ? "−" : "+"}${formatCents(Math.abs(cents))}`
}

/* Spent is net of refunds. A transfer is not income or spend. */
export function getTotals(transactions: Transaction[]) {
  let incomeCents = 0
  let spentCents = 0
  for (const t of transactions) {
    if (t.type === "income") incomeCents += t.amountCents
    else if (isSpending(t)) spentCents += spendCents(t)
  }
  return { incomeCents, spentCents, netCents: incomeCents - spentCents }
}
