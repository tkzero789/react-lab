"use client"

/* Form for an account name, kind, bank, card network, wallet funding, and the last 4 digits */

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import type { Id } from "@/convex/_generated/dataModel"
import {
  canFundWallet,
  getIssuersForKind,
  hasLast4,
  hasNetwork,
  isAccountIssuer,
  isPaymentNetwork,
  ISSUER_LABELS,
  LAST4_PATTERN,
  MAX_NAME_LENGTH,
  NETWORK_LABELS,
  PAYMENT_NETWORKS,
  type AccountIssuer,
  type PaymentNetwork,
} from "@/types/finance"
import {
  ACCOUNT_KIND_LABELS,
  ACCOUNT_KINDS,
  formatAccount,
  NO_ACCOUNT,
  type Account,
  type AccountKey,
  type AccountKind,
} from "../lib/transactions"
import AccountLogo, {
  BrandLogo,
  ISSUER_LOGOS,
  NETWORK_LOGOS,
} from "./account-logo"
import ItemSelect, { type SelectOption } from "./item-select"

/* Null removes a stored value. The update mutation keeps a value that is left out. */
export type AccountFormValues = {
  name: string
  kind: AccountKind
  last4?: string
  issuer: AccountIssuer | null
  network: PaymentNetwork | null
  fundingAccountId: Id<"accounts"> | null
}

type Props = {
  account?: Account
  /* All accounts of the user, for the wallet funding options */
  accounts: Account[]
  onSubmit: (values: AccountFormValues) => void
  submitLabel: string
  isPending?: boolean
}

/* Select values must be strings, so this key stands for "no value" */
const NONE = "none"

const labelClass = "text-sm font-medium"

export default function AccountForm({
  account,
  accounts,
  onSubmit,
  submitLabel,
  isPending = false,
}: Props) {
  const id = React.useId()
  const [name, setName] = React.useState(account?.name ?? "")
  const [kind, setKind] = React.useState<AccountKind>(account?.kind ?? "credit")
  const [last4, setLast4] = React.useState(account?.last4 ?? "")
  const [issuer, setIssuer] = React.useState<AccountIssuer | null>(
    account?.issuer && isAccountIssuer(account.issuer) ? account.issuer : null
  )
  const [network, setNetwork] = React.useState<PaymentNetwork | null>(
    account?.network && isPaymentNetwork(account.network)
      ? account.network
      : null
  )
  const [fundingKey, setFundingKey] = React.useState<AccountKey>(
    account?.fundingAccountId ?? NO_ACCOUNT
  )
  const [isSubmitted, setIsSubmitted] = React.useState(false)

  /* Derive the values from the kind, so a kind change does not erase the choice of the user */
  const issuers = getIssuersForKind(kind)
  const shownIssuer = issuer && issuers.includes(issuer) ? issuer : null
  const shownNetwork = hasNetwork(kind) ? network : null
  const fundingAccounts = accounts.filter(
    (a) => a._id !== account?._id && canFundWallet(a.kind)
  )
  const shownFunding =
    kind === "wallet" && fundingAccounts.some((a) => a._id === fundingKey)
      ? fundingKey
      : NO_ACCOUNT

  const isNameInvalid = isSubmitted && !name.trim()
  const isLast4Invalid =
    isSubmitted && hasLast4(kind) && !LAST4_PATTERN.test(last4.trim())

  const kindItems: SelectOption<AccountKind>[] = ACCOUNT_KINDS.map((value) => ({
    value,
    label: ACCOUNT_KIND_LABELS[value],
  }))
  const issuerItems: SelectOption<AccountIssuer | typeof NONE>[] = [
    { value: NONE, label: "None" },
    ...issuers.map((value) => ({
      value,
      label: ISSUER_LABELS[value],
      icon: <BrandLogo logo={ISSUER_LOGOS[value]} size="sm" />,
    })),
  ]
  const networkItems: SelectOption<PaymentNetwork | typeof NONE>[] = [
    { value: NONE, label: "None" },
    ...PAYMENT_NETWORKS.map((value) => ({
      value,
      label: NETWORK_LABELS[value],
      icon: <BrandLogo logo={NETWORK_LOGOS[value]} size="sm" />,
    })),
  ]
  const fundingItems: SelectOption<AccountKey>[] = [
    { value: NO_ACCOUNT, label: "Not set" },
    ...fundingAccounts.map((a) => ({
      value: a._id,
      label: formatAccount(a),
      icon: <AccountLogo account={a} size="sm" />,
    })),
  ]

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitted(true)
    const digits = last4.trim()
    if (!name.trim()) return
    if (hasLast4(kind) && !LAST4_PATTERN.test(digits)) return
    onSubmit({
      name: name.trim(),
      kind,
      last4: hasLast4(kind) ? digits : undefined,
      issuer: shownIssuer,
      network: shownNetwork,
      fundingAccountId: shownFunding === NO_ACCOUNT ? null : shownFunding,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col" noValidate>
      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-name`} className={labelClass}>
            Name
          </label>
          <Input
            id={`${id}-name`}
            placeholder="e.g. Chase Sapphire Preferred"
            maxLength={MAX_NAME_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={isNameInvalid}
          />
          {isNameInvalid && (
            <p className="text-xs text-destructive">Give the account a name.</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <span className={labelClass}>Kind</span>
          <ItemSelect
            label="Kind"
            items={kindItems}
            value={kind}
            onValueChange={setKind}
          />
        </div>

        {issuers.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className={labelClass}>
              {kind === "wallet" ? "Provider" : "Bank"}
            </span>
            <ItemSelect
              label={kind === "wallet" ? "Provider" : "Bank"}
              items={issuerItems}
              value={shownIssuer ?? NONE}
              onValueChange={(next) => setIssuer(next === NONE ? null : next)}
            />
          </div>
        )}

        {hasNetwork(kind) && (
          <div className="flex flex-col gap-2">
            <span className={labelClass}>Network</span>
            <ItemSelect
              label="Network"
              items={networkItems}
              value={shownNetwork ?? NONE}
              onValueChange={(next) => setNetwork(next === NONE ? null : next)}
            />
          </div>
        )}

        {kind === "wallet" && (
          <div className="flex flex-col gap-2">
            <span className={labelClass}>Paid from</span>
            <ItemSelect
              label="Paid from"
              items={fundingItems}
              value={shownFunding}
              onValueChange={setFundingKey}
            />
            <p className="text-xs text-muted-foreground">
              {fundingAccounts.length === 0
                ? "Add a card or bank account first, then link it here."
                : "The card or bank account that the wallet charges. You set it by hand."}
            </p>
          </div>
        )}

        {hasLast4(kind) && (
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-last4`} className={labelClass}>
              Last 4 digits
            </label>
            <Input
              id={`${id}-last4`}
              inputMode="numeric"
              placeholder="e.g. 8911"
              maxLength={4}
              value={last4}
              onChange={(e) => setLast4(e.target.value)}
              aria-invalid={isLast4Invalid}
            />
            {isLast4Invalid && (
              <p className="text-xs text-destructive">Enter 4 digits.</p>
            )}
          </div>
        )}
      </div>

      <div className="mt-auto border-t p-4">
        <Button type="submit" disabled={isPending} className="w-full">
          {isPending && <Spinner />}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
