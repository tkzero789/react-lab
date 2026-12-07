"use client"

/* Every account with its spend and card payments for the selected month */

import { CreditCardIcon } from "lucide-react"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Id } from "@/convex/_generated/dataModel"
import { cn } from "@/lib/utils"
import { getAccountStats } from "../lib/accounts"
import { formatCents } from "../lib/money"
import {
  ACCOUNT_KIND_LABELS,
  formatAccount,
  type Account,
  type Transaction,
} from "../lib/transactions"
import AccountLogo from "./account-logo"
import AddAccount from "./add-account"

type Props = {
  accounts: Account[]
  transactions: Transaction[]
  openId?: Id<"accounts">
  onOpen: (account: Account) => void
}

export default function AccountsView({
  accounts,
  transactions,
  openId,
  onOpen,
}: Props) {
  if (accounts.length === 0) {
    return (
      <Empty className="rounded-md border p-6 md:p-8">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CreditCardIcon />
          </EmptyMedia>
          <EmptyTitle>No accounts yet</EmptyTitle>
          <EmptyDescription>
            Add your cards and bank accounts to see the spend on each one.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <AddAccount accounts={accounts} variant="outline" />
        </EmptyContent>
      </Empty>
    )
  }

  const { stats, notShown } = getAccountStats(accounts, transactions)
  const totalSpent =
    stats.reduce((sum, stat) => sum + stat.spentCents, 0) + notShown.spentCents
  const totalPaid = stats.reduce((sum, stat) => sum + stat.paidCents, 0)
  const accountsById = new Map(accounts.map((a) => [a._id, a]))

  function getFundingLabel(account: Account) {
    const funding =
      account.fundingAccountId && accountsById.get(account.fundingAccountId)
    return funding ? ` · Paid from ${formatAccount(funding)}` : null
  }

  function getDebitCardsLabel(account: Account) {
    const cards = account.debitCards ?? []
    if (cards.length === 0) return null
    return ` · Debit ${cards.map((card) => `••${card.last4}`).join(", ")}`
  }

  return (
    <section aria-label="Accounts" className="flex flex-col gap-3">
      <div className="rounded-md border">
        <Table className="min-w-lg">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Account</TableHead>
              <TableHead className="text-right">Spent</TableHead>
              <TableHead className="pr-4 text-right">Card payments</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stats.map(({ account, spentCents, paidCents }) => (
              <TableRow
                key={account._id}
                onClick={() => onOpen(account)}
                className={cn(
                  "cursor-pointer",
                  account._id === openId && "bg-table-row-hover"
                )}
              >
                <TableCell className="pl-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {/* A fixed slot keeps the names in line when some accounts have no logo */}
                    <span className="flex w-16 shrink-0 justify-center">
                      <AccountLogo account={account} />
                    </span>
                    {/* The click goes up to the row, which opens it. The button gives keyboard users a way to open the row. */}
                    <button
                      type="button"
                      aria-current={account._id === openId ? "true" : undefined}
                      className="flex min-w-0 flex-col rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="truncate font-medium">
                        {account.name}
                        {account.last4 && (
                          <span className="font-normal text-muted-foreground">
                            {" "}
                            ••{account.last4}
                          </span>
                        )}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {ACCOUNT_KIND_LABELS[account.kind]}
                        {getFundingLabel(account)}
                        {getDebitCardsLabel(account)}
                      </span>
                    </button>
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCents(spentCents)}
                </TableCell>
                <TableCell className="pr-4 text-right text-success tabular-nums">
                  {paidCents > 0 && formatCents(paidCents)}
                </TableCell>
              </TableRow>
            ))}
            {notShown.count > 0 && (
              <TableRow>
                <TableCell className="pl-4">
                  <div className="flex flex-col">
                    <span className="font-medium">Not shown</span>
                    <span className="text-xs text-muted-foreground">
                      The source did not show the account
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCents(notShown.spentCents)}
                </TableCell>
                <TableCell />
              </TableRow>
            )}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell className="pl-4 font-medium">Total</TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatCents(totalSpent)}
              </TableCell>
              <TableCell className="pr-4 text-right font-medium tabular-nums">
                {formatCents(totalPaid)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        Spent is net of refunds. Card payments are transfers into the account,
        so they do not count as spend.
      </p>
    </section>
  )
}
