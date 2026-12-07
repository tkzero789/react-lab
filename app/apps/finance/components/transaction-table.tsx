"use client"

/* Searchable, filterable transaction list grouped by date, with bulk budget moves and bulk delete */

import React from "react"
import { useMutation } from "convex/react"
import { format, parseISO } from "date-fns"
import { PaperclipIcon, ReceiptTextIcon, SearchIcon, XIcon } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"
import {
  ALL,
  formatAccount,
  formatAmount,
  formatNet,
  getAccountLabel,
  getAmountClass,
  getBudgetKey,
  getBudgetLabel,
  getTitle,
  getTotals,
  isSpending,
  NO_ACCOUNT,
  TRANSACTION_TYPES,
  TYPE_LABELS,
  UNASSIGNED,
  type Account,
  type AccountKey,
  type Budget,
  type BudgetFilter,
  type BudgetKey,
  type Transaction,
} from "../lib/transactions"
import { getAccountLogo, BrandLogo } from "./account-logo"
import BudgetIcon from "./budget-icon"

const COLUMN_COUNT = 5

type Item<Value extends string = string> = { value: Value; label: string }

function FilterSelect<Value extends string>({
  label,
  items,
  value,
  onValueChange,
}: {
  label: string
  items: Item<Value>[]
  value: Value
  onValueChange: (value: Value) => void
}) {
  return (
    <Select<Value>
      items={items}
      value={value}
      onValueChange={(next) => next && onValueChange(next)}
    >
      <SelectTrigger aria-label={label} className="w-full sm:w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

/* The list arrives sorted by date, newest first, so a new group starts when the date changes */
function groupByDate(transactions: Transaction[]) {
  const groups: { date: string; items: Transaction[] }[] = []
  for (const t of transactions) {
    const last = groups.at(-1)
    if (last?.date === t.date) last.items.push(t)
    else groups.push({ date: t.date, items: [t] })
  }
  return groups
}

type TypeFilter = typeof ALL | Transaction["type"]
type AccountFilter = typeof ALL | AccountKey

/* A transfer matches the account on both of its ends */
function matchesAccount(t: Transaction, key: AccountKey) {
  const ids =
    t.type === "transfer" ? [t.accountId, t.toAccountId] : [t.accountId]
  return key === NO_ACCOUNT ? ids.includes(undefined) : ids.includes(key)
}

type Props = {
  transactions: Transaction[]
  budgets: Budget[]
  accounts: Account[]
  budgetFilter: BudgetFilter
  onBudgetFilterChange: (filter: BudgetFilter) => void
  openId?: Id<"transactions">
  onOpen: (transaction: Transaction) => void
  /* Runs when the user checks a row, because the details sheet covers the bulk actions */
  onCheck?: () => void
}

export default function TransactionTable({
  transactions,
  budgets,
  accounts,
  budgetFilter,
  onBudgetFilterChange,
  openId,
  onOpen,
  onCheck,
}: Props) {
  const setBudget = useMutation(api.transactions.setBudget)
  const removeTransactions = useMutation(api.transactions.remove)

  const [search, setSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>(ALL)
  const [accountFilter, setAccountFilter] = React.useState<AccountFilter>(ALL)
  const [selectedIds, setSelectedIds] = React.useState<Set<Id<"transactions">>>(
    () => new Set()
  )
  const budgetsById = new Map(budgets.map((b) => [b._id, b]))
  const budgetNames = new Map(budgets.map((b) => [b._id, b.name]))
  const accountNames = new Map(accounts.map((a) => [a._id, formatAccount(a)]))
  const accountsById = new Map(accounts.map((a) => [a._id, a]))
  const budgetItems: Item<BudgetKey>[] = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...budgets.map((b) => ({ value: b._id, label: b.name })),
  ]
  const query = search.trim().toLowerCase()
  const isFiltered =
    query !== "" ||
    typeFilter !== ALL ||
    budgetFilter !== ALL ||
    accountFilter !== ALL

  const visible = transactions.filter((t) => {
    if (typeFilter !== ALL && t.type !== typeFilter) return false
    if (accountFilter !== ALL && !matchesAccount(t, accountFilter)) {
      return false
    }
    if (budgetFilter !== ALL) {
      if (!isSpending(t) || getBudgetKey(t) !== budgetFilter) return false
    }
    if (!query) return true
    return [
      t.merchant,
      t.note,
      getBudgetLabel(t, budgetNames),
      getAccountLabel(t, accountNames),
    ].some((text) => text?.toLowerCase().includes(query))
  })

  /* Derive the selection from the visible rows, so a bulk action never touches a hidden row */
  const selected = visible.filter((t) => selectedIds.has(t._id))
  const selectedHasNoBudget = selected.some((t) => !isSpending(t))
  const allSelected = visible.length > 0 && selected.length === visible.length

  function toggle(id: Id<"transactions">, checked: boolean) {
    if (checked) onCheck?.()
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  function toggleAll(checked: boolean) {
    if (checked) onCheck?.()
    setSelectedIds(new Set(checked ? visible.map((t) => t._id) : []))
  }

  function clearSelection() {
    setSelectedIds(new Set())
  }

  function clearFilters() {
    setSearch("")
    setTypeFilter(ALL)
    setAccountFilter(ALL)
    onBudgetFilterChange(ALL)
  }

  function handleMove(key: BudgetKey) {
    setBudget({
      ids: selected.map((t) => t._id),
      budgetId: key === UNASSIGNED ? undefined : key,
    })
      .then(clearSelection)
      .catch((error) =>
        toast.error(
          error instanceof Error ? error.message : "Could not move transactions"
        )
      )
  }

  function handleDelete() {
    removeTransactions({ ids: selected.map((t) => t._id) })
      .then(clearSelection)
      .catch(() => toast.error("Could not delete transactions"))
  }

  return (
    <section aria-label="Transactions" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <InputGroup className="sm:max-w-72 sm:flex-1">
          <InputGroupAddon>
            <SearchIcon />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search merchants, notes, categories, and accounts"
            placeholder="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </InputGroup>
        <FilterSelect<TypeFilter>
          label="Type"
          value={typeFilter}
          onValueChange={setTypeFilter}
          items={[
            { value: ALL, label: "All types" },
            ...TRANSACTION_TYPES.map((value) => ({
              value,
              label: TYPE_LABELS[value],
            })),
          ]}
        />
        <FilterSelect<BudgetFilter>
          label="Category"
          value={budgetFilter}
          onValueChange={onBudgetFilterChange}
          items={[{ value: ALL, label: "All categories" }, ...budgetItems]}
        />
        <FilterSelect<AccountFilter>
          label="Account"
          value={accountFilter}
          onValueChange={setAccountFilter}
          items={[
            { value: ALL, label: "All accounts" },
            ...accounts.map((a) => ({ value: a._id, label: formatAccount(a) })),
            { value: NO_ACCOUNT, label: "Not shown" },
          ]}
        />
        {isFiltered && (
          <Button variant="ghost" onClick={clearFilters} className="self-start">
            Clear filters
          </Button>
        )}

        {/* The selection sits in the filter row, so selecting a row does not push the table down */}
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={clearSelection}
              aria-label="Clear selection"
            >
              <XIcon />
            </Button>
            <span className="text-sm font-medium tabular-nums">
              {selected.length} selected
            </span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {formatNet(getTotals(selected).netCents)}
            </span>
            {selectedHasNoBudget ? (
              <span className="text-xs text-muted-foreground">
                Income and transfers have no category
              </span>
            ) : (
              <Select<BudgetKey>
                items={budgetItems}
                value={null}
                onValueChange={(key) => key && handleMove(key)}
              >
                <SelectTrigger size="sm">
                  <SelectValue placeholder="Move to category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {budgetItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
            <AlertDialog>
              <AlertDialogTrigger
                render={
                  <Button variant="outline" size="sm">
                    Delete
                  </Button>
                }
              />
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogDescription>
                    Delete {selected.length}{" "}
                    {selected.length === 1 ? "transaction" : "transactions"}?
                    You cannot undo this.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={handleDelete}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <Empty className="rounded-md border p-6 md:p-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ReceiptTextIcon />
            </EmptyMedia>
            <EmptyTitle>
              {transactions.length === 0
                ? "No transactions this month"
                : "No matches"}
            </EmptyTitle>
            <EmptyDescription>
              {transactions.length === 0
                ? "Add a transaction, and it shows here."
                : "No transactions match your search and filters."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-md border">
          <Table className="min-w-2xl">
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 pl-4">
                  <Checkbox
                    checked={allSelected}
                    indeterminate={selected.length > 0 && !allSelected}
                    onCheckedChange={toggleAll}
                    aria-label="Select all transactions"
                  />
                </TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Account</TableHead>
                <TableHead className="pr-4 text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groupByDate(visible).map((group) => (
                <React.Fragment key={group.date}>
                  <TableRow className="bg-muted hover:bg-muted active:bg-muted">
                    <TableCell colSpan={COLUMN_COUNT - 1} className="pl-4">
                      <span className="text-xs font-medium">
                        {format(parseISO(group.date), "EEE, MMM d")}
                      </span>
                    </TableCell>
                    <TableCell className="pr-4 text-right text-xs text-muted-foreground tabular-nums">
                      {formatNet(getTotals(group.items).netCents)}
                    </TableCell>
                  </TableRow>
                  {group.items.map((t) => (
                    <TableRow
                      key={t._id}
                      data-state={
                        selectedIds.has(t._id) ? "selected" : undefined
                      }
                      onClick={() => onOpen(t)}
                      className={cn(
                        "cursor-pointer",
                        /* The date rows use bg-muted, so the open row takes the hover color */
                        t._id === openId && "bg-table-row-hover"
                      )}
                    >
                      {/* A click on the checkbox selects the row, so it must not open the row */}
                      <TableCell
                        className="pl-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Checkbox
                          checked={selectedIds.has(t._id)}
                          onCheckedChange={(checked) => toggle(t._id, checked)}
                          aria-label="Select transaction"
                          className="bg-background"
                        />
                      </TableCell>
                      <TableCell className="max-w-72">
                        <Description
                          transaction={t}
                          isOpen={t._id === openId}
                        />
                      </TableCell>
                      <TableCell>
                        <BudgetCell
                          transaction={t}
                          budgetsById={budgetsById}
                          budgetNames={budgetNames}
                        />
                      </TableCell>
                      <TableCell className="max-w-56">
                        <AccountCell
                          transaction={t}
                          accountsById={accountsById}
                        />
                      </TableCell>
                      <TableCell
                        className={cn(
                          "pr-4 text-right font-medium tabular-nums",
                          getAmountClass(t)
                        )}
                      >
                        {formatAmount(t)}
                      </TableCell>
                    </TableRow>
                  ))}
                </React.Fragment>
              ))}
            </TableBody>
          </Table>
          <div className="flex flex-wrap justify-between gap-2 border-t px-4 py-3 text-sm tabular-nums">
            <span className="text-muted-foreground">
              {isFiltered
                ? `${visible.length} of ${transactions.length} transactions`
                : `${transactions.length} transactions`}
            </span>
            <span className="font-medium">
              Net {formatNet(getTotals(visible).netCents)}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}

function BudgetCell({
  transaction,
  budgetsById,
  budgetNames,
}: {
  transaction: Transaction
  budgetsById: Map<Id<"budgets">, Budget>
  budgetNames: Map<Id<"budgets">, string>
}) {
  const budget =
    isSpending(transaction) && transaction.budgetId
      ? budgetsById.get(transaction.budgetId)
      : undefined

  return (
    <span className="flex items-center gap-2">
      {budget && <BudgetIcon budget={budget} size="sm" />}
      {getBudgetLabel(transaction, budgetNames)}
    </span>
  )
}

/* A transfer shows both of its accounts */
function AccountCell({
  transaction,
  accountsById,
}: {
  transaction: Transaction
  accountsById: Map<Id<"accounts">, Account>
}) {
  const mark = (id: Id<"accounts"> | undefined) => (
    <AccountMark id={id} accountsById={accountsById} />
  )
  if (transaction.type === "transfer") {
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        {mark(transaction.accountId)}
        <span aria-hidden className="text-muted-foreground">
          →
        </span>
        <span className="sr-only">to</span>
        {mark(transaction.toAccountId)}
      </span>
    )
  }
  return mark(transaction.accountId)
}

/* The logo alone does not tell two cards of one bank apart, so the last 4 digits stay next to it */
function AccountMark({
  id,
  accountsById,
}: {
  id: Id<"accounts"> | undefined
  accountsById: Map<Id<"accounts">, Account>
}) {
  const account = id ? accountsById.get(id) : undefined
  if (!account) {
    return (
      <span className="truncate text-muted-foreground">
        {id ? "Unknown" : "Not shown"}
      </span>
    )
  }

  const label = formatAccount(account)
  const logo = getAccountLogo(account)
  if (!logo) return <span className="truncate">{label}</span>

  const funding = account.fundingAccountId
    ? accountsById.get(account.fundingAccountId)
    : undefined
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span className="inline-flex shrink-0 items-center gap-1" />}
      >
        <BrandLogo logo={logo} />
        {account.last4 && (
          <span
            aria-hidden
            className="text-xs text-muted-foreground tabular-nums"
          >
            {account.last4}
          </span>
        )}
        <span className="sr-only">{label}</span>
      </TooltipTrigger>
      <TooltipContent>
        {funding ? `${label}, paid from ${formatAccount(funding)}` : label}
      </TooltipContent>
    </Tooltip>
  )
}

/* The merchant on top, and the note below it when both exist */
function Description({
  transaction,
  isOpen,
}: {
  transaction: Transaction
  isOpen: boolean
}) {
  const title = getTitle(transaction)
  const detail = transaction.merchant ? transaction.note : undefined

  return (
    /* The click goes up to the row, which opens it. The button gives keyboard users a way to open the row. */
    <button
      type="button"
      aria-current={isOpen ? "true" : undefined}
      className="flex w-full min-w-0 flex-col rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">
          {title ?? (
            <span className="text-muted-foreground">No description</span>
          )}
        </span>
        {transaction.attachments?.length ? (
          <>
            <PaperclipIcon
              aria-hidden
              className="size-3.5 shrink-0 text-muted-foreground"
            />
            <span className="sr-only">Has attachments</span>
          </>
        ) : null}
      </span>
      {detail && (
        <span className="truncate text-xs text-muted-foreground">{detail}</span>
      )}
    </button>
  )
}
