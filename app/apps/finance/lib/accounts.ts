/* Spend and card payments for each account in one month */

import {
  isSpending,
  NO_ACCOUNT,
  spendCents,
  type Account,
  type AccountKey,
  type Transaction,
} from "./transactions"

export type AccountTotals = {
  /* Net of refunds */
  spentCents: number
  /* Transfers into the account, such as a credit card payment */
  paidCents: number
  count: number
}

const EMPTY: AccountTotals = { spentCents: 0, paidCents: 0, count: 0 }

export function getAccountTotals(transactions: Transaction[]) {
  const totals = new Map<AccountKey, AccountTotals>()
  function add(key: AccountKey, change: Partial<AccountTotals>) {
    const entry = totals.get(key) ?? { ...EMPTY }
    entry.spentCents += change.spentCents ?? 0
    entry.paidCents += change.paidCents ?? 0
    entry.count += 1
    totals.set(key, entry)
  }

  for (const t of transactions) {
    if (isSpending(t)) {
      add(t.accountId ?? NO_ACCOUNT, { spentCents: spendCents(t) })
    } else if (t.type === "transfer" && t.toAccountId) {
      add(t.toAccountId, { paidCents: t.amountCents })
    }
  }
  return totals
}

/* Accounts with the most spend come first, because they matter most this month */
export function getAccountStats(
  accounts: Account[],
  transactions: Transaction[]
) {
  const totals = getAccountTotals(transactions)
  const stats = accounts
    .map((account) => ({ account, ...(totals.get(account._id) ?? EMPTY) }))
    .sort(
      (a, b) =>
        b.spentCents - a.spentCents ||
        a.account.name.localeCompare(b.account.name)
    )
  return { stats, notShown: totals.get(NO_ACCOUNT) ?? EMPTY }
}
