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
import { MAX_ACCOUNTS } from "@/types/finance"
import { getAccountStats } from "../lib/accounts"
import { formatCents } from "../lib/money"
import {
  ACCOUNT_KIND_LABELS,
  formatAccount,
  type Account,
  type Transaction,
} from "../lib/transactions"
import AccountActions from "./account-actions"
import AccountLogo from "./account-logo"
import AddAccount from "./add-account"

type Props = {
  accounts: Account[]
  transactions: Transaction[]
}

export default function AccountsView({ accounts, transactions }: Props) {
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
          <AddAccount accounts={accounts} />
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

  return (
    <section aria-label="Accounts" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Spend by account</h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {accounts.length}/{MAX_ACCOUNTS}
        </span>
        <div className="ml-auto">
          <AddAccount accounts={accounts} />
        </div>
      </div>

      <div className="rounded-md border">
        <Table className="min-w-lg">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Account</TableHead>
              <TableHead className="text-right">Spent</TableHead>
              <TableHead className="text-right">Card payments</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {stats.map(({ account, spentCents, paidCents }) => (
              <TableRow key={account._id}>
                <TableCell className="pl-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {/* A fixed slot keeps the names in line when some accounts have no logo */}
                    <span className="flex w-16 shrink-0 justify-center">
                      <AccountLogo account={account} />
                    </span>
                    <div className="flex min-w-0 flex-col">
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
                      </span>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatCents(spentCents)}
                </TableCell>
                <TableCell className="text-right text-success tabular-nums">
                  {paidCents > 0 && formatCents(paidCents)}
                </TableCell>
                <TableCell>
                  <AccountActions account={account} accounts={accounts} />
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
              <TableCell className="text-right font-medium tabular-nums">
                {formatCents(totalPaid)}
              </TableCell>
              <TableCell />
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
