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
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/convex/_generated/api"
import { getCommitProps, isSameJson, useDraft } from "@/hooks/use-draft"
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
import AccountLogo from "./account-logo"
import BudgetIcon from "./budget-icon"
import ItemSelect, { type SelectOption } from "./item-select"

export type TransactionInput = FunctionArgs<
  typeof api.transactions.add
>["transaction"]

type Props = {
  budgets: Budget[]
  accounts: Account[]
  transaction?: Transaction
  /* An AttachmentField. A new transaction keeps drafts, and a saved one saves each change at once. */
  attachments?: React.ReactNode
} & (
  | {
      onSubmit: (input: TransactionInput) => void
      submitLabel: string
      isPending?: boolean
      /* Content on the left of the submit button */
      footerStart?: React.ReactNode
    }
  | {
      /* Saves each valid change, so the form has no submit button. A rejected save resets the draft. */
      onAutosave: (input: TransactionInput) => Promise<unknown>
    }
)

type Draft = {
  type: TransactionType
  amount: string
  /* The local date as yyyy-MM-dd, because toISOString() gives the UTC date */
  date: string
  merchant: string
  budgetKey: BudgetKey
  accountKey: AccountKey
  toAccountKey: AccountKey
  note: string
  links: Link[]
}

const labelClass = "text-sm font-medium"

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

function toDraft(transaction: Transaction | undefined): Draft {
  return {
    type: transaction?.type ?? "expense",
    amount: transaction ? centsToText(transaction.amountCents) : "",
    date: transaction?.date ?? format(new Date(), "yyyy-MM-dd"),
    merchant: transaction?.merchant ?? "",
    budgetKey:
      (transaction && isSpending(transaction) && transaction.budgetId) ||
      UNASSIGNED,
    accountKey: toKey(transaction?.accountId),
    toAccountKey: toKey(
      transaction?.type === "transfer" ? transaction.toAccountId : undefined
    ),
    note: transaction?.note ?? "",
    links: transaction?.links ?? [],
  }
}

function isSameAccount(draft: Draft) {
  return (
    draft.type === "transfer" &&
    draft.accountKey !== NO_ACCOUNT &&
    draft.accountKey === draft.toAccountKey
  )
}

/* Null when a field is not valid */
function toInput(draft: Draft): TransactionInput | null {
  const amountCents = parseCents(draft.amount)
  if (amountCents === null || isSameAccount(draft)) return null

  const base = {
    amountCents,
    date: draft.date,
    note: draft.note.trim() || undefined,
    links: draft.links.map(({ url, label }) => ({ url, label: label ?? "" })),
    accountId: fromKey(draft.accountKey),
  }
  const withMerchant = { ...base, merchant: draft.merchant.trim() || undefined }
  if (draft.type === "transfer") {
    return {
      ...base,
      type: "transfer",
      toAccountId: fromKey(draft.toAccountKey),
    }
  }
  if (draft.type === "income") return { ...withMerchant, type: "income" }
  return {
    ...withMerchant,
    type: draft.type,
    budgetId: draft.budgetKey === UNASSIGNED ? undefined : draft.budgetKey,
  }
}

export default function TransactionForm(props: Props) {
  const { budgets, accounts, transaction, attachments } = props
  const onAutosave = "onAutosave" in props ? props.onAutosave : undefined
  const id = React.useId()
  const formId = `${id}-form`

  const { draft, change, reset } = useDraft(toDraft(transaction))
  const [isSubmitted, setIsSubmitted] = React.useState(false)

  const isAmountInvalid = isSubmitted && parseCents(draft.amount) === null

  function save(next: Draft) {
    if (!onAutosave) return
    const input = toInput(next)
    if (!input) {
      setIsSubmitted(true)
      return
    }
    if (isSameJson(input, toInput(toDraft(transaction)))) return
    onAutosave(input).catch(reset)
  }

  /* A choice saves at once. A text field saves on blur. */
  function update(patch: Partial<Draft>) {
    change(patch)
    save({ ...draft, ...patch })
  }

  const commitProps = onAutosave ? getCommitProps(() => save(draft)) : {}

  const budgetItems: SelectOption<BudgetKey>[] = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...budgets.map((b) => ({
      value: b._id,
      label: b.name,
      icon: <BudgetIcon budget={b} size="sm" />,
    })),
  ]
  const accountItems: SelectOption<AccountKey>[] = [
    { value: NO_ACCOUNT, label: "Not shown" },
    ...accounts.map((a) => ({
      value: a._id,
      label: formatAccount(a),
      icon: <AccountLogo account={a} size="sm" />,
    })),
  ]

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!("onSubmit" in props)) return
    setIsSubmitted(true)
    const input = toInput(draft)
    if (input) props.onSubmit(input)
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
              value={draft.amount}
              onChange={(e) => change({ amount: e.target.value })}
              {...commitProps}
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
            value={parseISO(draft.date)}
            onChange={(next) => update({ date: format(next, "yyyy-MM-dd") })}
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
              value={draft.merchant}
              onChange={(e) => change({ merchant: e.target.value })}
              {...commitProps}
            />
          </div>
        )}

        {(panel === "expense" || panel === "refund") && (
          <div className="flex flex-col gap-2">
            <span className={labelClass}>Category</span>
            <ItemSelect
              label="Category"
              items={budgetItems}
              value={draft.budgetKey}
              onValueChange={(budgetKey) => update({ budgetKey })}
            />
          </div>
        )}

        <div className="flex flex-col gap-2">
          <span className={labelClass}>{ACCOUNT_LABELS[panel]}</span>
          <ItemSelect
            label={ACCOUNT_LABELS[panel]}
            items={accountItems}
            value={draft.accountKey}
            onValueChange={(accountKey) => update({ accountKey })}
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
              value={draft.toAccountKey}
              onValueChange={(toAccountKey) => update({ toAccountKey })}
            />
            {isSameAccount(draft) && (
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
            value={draft.note}
            onChange={(e) => change({ note: e.target.value })}
            {...commitProps}
          />
        </div>
      </>
    )
  }

  return (
    <div className="flex flex-1 flex-col">
      <form id={formId} onSubmit={handleSubmit} noValidate>
        <Tabs
          value={draft.type}
          onValueChange={(type: TransactionType) => update({ type })}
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
          links={draft.links}
          showEmoji={false}
          onChange={async (links) => update({ links })}
        />
      </div>

      {attachments && (
        <div className="flex flex-col gap-2 px-4 pb-4">
          <span className={labelClass}>Attachments</span>
          {attachments}
        </div>
      )}

      {"onSubmit" in props && (
        <div className="mt-auto flex items-center gap-3 border-t p-4">
          {props.footerStart}
          <Button
            type="submit"
            form={formId}
            disabled={props.isPending}
            className={props.footerStart ? "ml-auto" : "w-full"}
          >
            {props.isPending && <Spinner />}
            {props.submitLabel}
          </Button>
        </div>
      )}
    </div>
  )
}
