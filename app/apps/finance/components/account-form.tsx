"use client"

/* Form for an account name, kind, and the last 4 digits */

import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { LAST4_PATTERN, MAX_NAME_LENGTH } from "@/types/finance"
import {
  ACCOUNT_KIND_LABELS,
  ACCOUNT_KINDS,
  type Account,
  type AccountKind,
} from "../lib/transactions"

export type AccountFormValues = {
  name: string
  kind: AccountKind
  last4?: string
}

type Props = {
  account?: Account
  onSubmit: (values: AccountFormValues) => void
  submitLabel: string
  isPending?: boolean
}

export default function AccountForm({
  account,
  onSubmit,
  submitLabel,
  isPending = false,
}: Props) {
  const id = React.useId()
  const [name, setName] = React.useState(account?.name ?? "")
  const [kind, setKind] = React.useState<AccountKind>(account?.kind ?? "credit")
  const [last4, setLast4] = React.useState(account?.last4 ?? "")
  const [isSubmitted, setIsSubmitted] = React.useState(false)

  const isNameInvalid = isSubmitted && !name.trim()
  const isLast4Invalid =
    isSubmitted && last4.trim() !== "" && !LAST4_PATTERN.test(last4.trim())

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitted(true)
    const digits = last4.trim()
    if (!name.trim() || (digits && !LAST4_PATTERN.test(digits))) return
    onSubmit({ name: name.trim(), kind, last4: digits || undefined })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col" noValidate>
      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-name`} className="text-sm font-medium">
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
          <span id={`${id}-kind`} className="text-sm font-medium">
            Kind
          </span>
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={1}
            value={[kind]}
            onValueChange={([next]) => next && setKind(next as AccountKind)}
            aria-labelledby={`${id}-kind`}
            className="w-full flex-wrap"
          >
            {ACCOUNT_KINDS.map((value) => (
              <ToggleGroupItem key={value} value={value}>
                {ACCOUNT_KIND_LABELS[value]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-last4`} className="text-sm font-medium">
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
          {isLast4Invalid ? (
            <p className="text-xs text-destructive">
              Enter 4 digits, or leave it empty.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Optional. It tells two cards with the same name apart.
            </p>
          )}
        </div>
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
