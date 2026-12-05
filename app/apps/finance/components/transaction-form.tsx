"use client"

/* Form for an expense, refund, income, or transfer */

import React from "react"
import type { FunctionArgs } from "convex/server"
import { format, parseISO } from "date-fns"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { api } from "@/convex/_generated/api"
import { cn } from "@/lib/utils"
import { MAX_MERCHANT_LENGTH, MAX_NOTE_LENGTH } from "@/types/finance"
import DatePicker, { type DatePreset } from "../../components/date-picker"
import LinksField from "../../components/links-field"
import type { Link } from "../../lib/links"
import { centsToText, parseCents } from "../lib/money"
import {
  formatAccount,
  isSpending,
  NO_ACCOUNT,
  TRANSACTION_TYPES,
  TYPE_LABELS,
  UNASSIGNED,
  type Account,
  type AccountKey,
  type Budget,
  type BudgetKey,
  type Transaction,
  type TransactionType,
} from "../lib/transactions"
import BudgetIcon from "./budget-icon"

export type TransactionInput = FunctionArgs<
  typeof api.transactions.add
>["transaction"]

type Props = {
  budgets: Budget[]
  accounts: Account[]
  transaction?: Transaction
  onSubmit: (input: TransactionInput) => void
  submitLabel: string
  isPending?: boolean
  /* Content on the left of the submit button */
  footerStart?: React.ReactNode
}

const labelClass = "text-sm font-medium"

/* Chips save a click, but too many chips are hard to scan, so a long list uses a select */
const MAX_BUDGET_CHIPS = 12

const DATE_PRESETS: DatePreset[] = [
  { label: "Today", days: 0 },
  { label: "Yesterday", days: -1 },
]

const MERCHANT_LABELS: Record<TransactionType, string> = {
  expense: "Merchant",
  refund: "Merchant",
  income: "From",
  transfer: "Merchant",
}

const ACCOUNT_LABELS: Record<TransactionType, string> = {
  expense: "Paid with",
  refund: "Refunded to",
  income: "Deposited to",
  transfer: "From account",
}

function toKey(id: Account["_id"] | undefined): AccountKey {
  return id ?? NO_ACCOUNT
}

function fromKey(key: AccountKey) {
  return key === NO_ACCOUNT ? undefined : key
}

export default function TransactionForm({
  budgets,
  accounts,
  transaction,
  onSubmit,
  submitLabel,
  isPending = false,
  footerStart,
}: Props) {
  const id = React.useId()
  const formId = `${id}-form`

  const [type, setType] = React.useState<TransactionType>(
    transaction?.type ?? "expense"
  )
  const [amount, setAmount] = React.useState(
    transaction ? centsToText(transaction.amountCents) : ""
  )
  /* The local date, because toISOString() gives the UTC date */
  const [date, setDate] = React.useState(() =>
    transaction ? parseISO(transaction.date) : new Date()
  )
  const [merchant, setMerchant] = React.useState(transaction?.merchant ?? "")
  const [budgetKey, setBudgetKey] = React.useState<BudgetKey>(
    (transaction && isSpending(transaction) && transaction.budgetId) ||
      UNASSIGNED
  )
  const [accountKey, setAccountKey] = React.useState<AccountKey>(
    toKey(transaction?.accountId)
  )
  const [toAccountKey, setToAccountKey] = React.useState<AccountKey>(
    toKey(
      transaction?.type === "transfer" ? transaction.toAccountId : undefined
    )
  )
  const [note, setNote] = React.useState(transaction?.note ?? "")
  const [links, setLinks] = React.useState<Link[]>(transaction?.links ?? [])
  const [isSubmitted, setIsSubmitted] = React.useState(false)

  const amountCents = parseCents(amount)
  const isAmountInvalid = isSubmitted && amountCents === null
  const isSameAccount =
    type === "transfer" &&
    accountKey !== NO_ACCOUNT &&
    accountKey === toAccountKey

  const budgetItems: { value: BudgetKey; label: string; budget?: Budget }[] = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...budgets.map((b) => ({ value: b._id, label: b.name, budget: b })),
  ]
  const accountItems: { value: AccountKey; label: string }[] = [
    { value: NO_ACCOUNT, label: "Not shown" },
    ...accounts.map((a) => ({ value: a._id, label: formatAccount(a) })),
  ]

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitted(true)
    if (amountCents === null || isSameAccount) return

    const base = {
      amountCents,
      date: format(date, "yyyy-MM-dd"),
      note: note.trim() || undefined,
      links: links.map(({ url, label }) => ({ url, label: label ?? "" })),
      accountId: fromKey(accountKey),
    }
    const withMerchant = { ...base, merchant: merchant.trim() || undefined }
    if (type === "transfer") {
      onSubmit({ ...base, type, toAccountId: fromKey(toAccountKey) })
    } else if (type === "income") {
      onSubmit({ ...withMerchant, type })
    } else {
      onSubmit({
        ...withMerchant,
        type,
        budgetId: budgetKey === UNASSIGNED ? undefined : budgetKey,
      })
    }
  }

  function renderFields(panel: TransactionType) {
    return (
      <>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-amount`} className={labelClass}>
            Amount
          </label>
          <InputGroup>
            <InputGroupAddon>$</InputGroupAddon>
            <InputGroupInput
              id={`${id}-amount`}
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={isAmountInvalid}
              aria-describedby={
                isAmountInvalid ? `${id}-amount-error` : undefined
              }
            />
          </InputGroup>
          {isAmountInvalid && (
            <p id={`${id}-amount-error`} className="text-xs text-destructive">
              Enter an amount more than zero, like 12.99.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label className={labelClass}>Date</label>
          <DatePicker
            id={`${id}-date`}
            value={date}
            onChange={setDate}
            presets={DATE_PRESETS}
          />
        </div>

        {panel !== "transfer" && (
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-merchant`} className={labelClass}>
              {MERCHANT_LABELS[panel]}
            </label>
            <Input
              id={`${id}-merchant`}
              placeholder={panel === "income" ? "e.g. Employer" : "e.g. Costco"}
              maxLength={MAX_MERCHANT_LENGTH}
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
            />
          </div>
        )}

        {(panel === "expense" || panel === "refund") && (
          <div className="flex flex-col gap-2">
            <span id={`${id}-budget`} className={labelClass}>
              Category
            </span>
            {budgetItems.length <= MAX_BUDGET_CHIPS ? (
              <ToggleGroup
                variant="outline"
                size="sm"
                spacing={1}
                value={[budgetKey]}
                onValueChange={([next]) =>
                  next && setBudgetKey(next as BudgetKey)
                }
                aria-labelledby={`${id}-budget`}
                className="w-full flex-wrap"
              >
                {budgetItems.map((item) => (
                  <ToggleGroupItem
                    key={item.value}
                    value={item.value}
                    className={cn(item.budget && "pl-1")}
                  >
                    {item.budget && (
                      <BudgetIcon budget={item.budget} size="sm" />
                    )}
                    {item.label}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            ) : (
              <ItemSelect
                label="Category"
                items={budgetItems}
                value={budgetKey}
                onValueChange={setBudgetKey}
              />
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <span className={labelClass}>{ACCOUNT_LABELS[panel]}</span>
          <ItemSelect
            label={ACCOUNT_LABELS[panel]}
            items={accountItems}
            value={accountKey}
            onValueChange={setAccountKey}
          />
          {accounts.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Add your cards in Accounts to pick one here.
            </p>
          )}
        </div>

        {panel === "transfer" && (
          <div className="flex flex-col gap-2">
            <span className={labelClass}>To account</span>
            <ItemSelect
              label="To account"
              items={accountItems}
              value={toAccountKey}
              onValueChange={setToAccountKey}
            />
            {isSameAccount && (
              <p className="text-xs text-destructive">
                Pick two different accounts.
              </p>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-note`} className={labelClass}>
            Note
          </label>
          <Input
            id={`${id}-note`}
            placeholder={
              panel === "transfer" ? "e.g. Card payment" : "e.g. Order #1234"
            }
            maxLength={MAX_NOTE_LENGTH}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </>
    )
  }

  return (
    <div className="flex flex-1 flex-col">
      <form id={formId} onSubmit={handleSubmit} noValidate>
        <Tabs
          value={type}
          onValueChange={(value: TransactionType) => setType(value)}
          className="gap-4 p-4 pb-0"
        >
          <TabsList className="w-full">
            {TRANSACTION_TYPES.map((value) => (
              <TabsTrigger key={value} value={value}>
                {TYPE_LABELS[value]}
              </TabsTrigger>
            ))}
          </TabsList>
          {/* Only the active panel mounts, so the field IDs stay unique */}
          {TRANSACTION_TYPES.map((value) => (
            <TabsContent
              key={value}
              value={value}
              className="flex flex-col gap-4"
            >
              {renderFields(value)}
            </TabsContent>
          ))}
        </Tabs>
      </form>

      {/* LinksField has its own form, and a form cannot sit inside another form */}
      <div className="flex flex-col gap-2 p-4">
        <label htmlFor={`${id}-links`} className={labelClass}>
          Links
        </label>
        <LinksField
          id={`${id}-links`}
          links={links}
          showEmoji={false}
          onChange={async (next) => setLinks(next)}
        />
      </div>

      <div className="mt-auto flex items-center gap-3 border-t p-4">
        {footerStart}
        <Button
          type="submit"
          form={formId}
          disabled={isPending}
          className={footerStart ? "ml-auto" : "w-full"}
        >
          {isPending && <Spinner />}
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}

function ItemSelect<Value extends string>({
  label,
  items,
  value,
  onValueChange,
}: {
  label: string
  items: { value: Value; label: string }[]
  value: Value
  onValueChange: (value: Value) => void
}) {
  return (
    <Select<Value>
      items={items}
      value={value}
      onValueChange={(next) => next && onValueChange(next)}
    >
      <SelectTrigger aria-label={label} className="w-full">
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
