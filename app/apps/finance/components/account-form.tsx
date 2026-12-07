"use client"

/* Form for an account name, kind, bank, card network, wallet funding, debit cards, and the last 4 digits */

import { PlusIcon, XIcon } from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import type { Id } from "@/convex/_generated/dataModel"
import { getCommitProps, isSameJson, useDraft } from "@/hooks/use-draft"
import {
  canFundWallet,
  getIssuersForKind,
  hasDebitCards,
  hasLast4,
  hasNetwork,
  isAccountIssuer,
  isPaymentNetwork,
  ISSUER_LABELS,
  LAST4_PATTERN,
  MAX_DEBIT_CARDS,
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
  debitCards: { last4: string; network?: PaymentNetwork }[]
  fundingAccountId: Id<"accounts"> | null
}

/* The key keeps each row and its focus in place when a row above it is removed */
type DebitCardRow = {
  key: number
  last4: string
  network: PaymentNetwork | null
}

type Props = {
  account?: Account
  /* All accounts of the user, for the wallet funding options */
  accounts: Account[]
} & (
  | {
      onSubmit: (values: AccountFormValues) => void
      submitLabel: string
      isPending?: boolean
    }
  | {
      /* Saves each valid change, so the form has no submit button. A rejected save resets the draft. */
      onAutosave: (values: AccountFormValues) => Promise<unknown>
    }
)

type Draft = {
  name: string
  kind: AccountKind
  last4: string
  issuer: AccountIssuer | null
  network: PaymentNetwork | null
  fundingKey: AccountKey
  debitCards: DebitCardRow[]
}

/* Select values must be strings, so this key stands for "no value" */
const NONE = "none"

const labelClass = "text-sm font-medium"

/* The saved rows use their index as the key. New keys start above every index, so the keys never clash. */
const FIRST_ADDED_CARD_KEY = MAX_DEBIT_CARDS

function toDraft(account: Account | undefined): Draft {
  return {
    name: account?.name ?? "",
    kind: account?.kind ?? "credit",
    last4: account?.last4 ?? "",
    issuer:
      account?.issuer && isAccountIssuer(account.issuer)
        ? account.issuer
        : null,
    network:
      account?.network && isPaymentNetwork(account.network)
        ? account.network
        : null,
    fundingKey: account?.fundingAccountId ?? NO_ACCOUNT,
    debitCards: (account?.debitCards ?? []).map((card, index) => ({
      key: index,
      last4: card.last4,
      network:
        card.network && isPaymentNetwork(card.network) ? card.network : null,
    })),
  }
}

/* A row key is local, so a saved list with other keys is still the same list */
function isSameField(a: unknown, b: unknown) {
  const withoutKeys = (value: unknown) =>
    JSON.stringify(value, (name, inner) => (name === "key" ? undefined : inner))
  return withoutKeys(a) === withoutKeys(b)
}

function isCardInvalid(cardDigits: string[], index: number) {
  return (
    !LAST4_PATTERN.test(cardDigits[index]) ||
    cardDigits.indexOf(cardDigits[index]) !== index
  )
}

export default function AccountForm(props: Props) {
  const { account, accounts } = props
  const onAutosave = "onAutosave" in props ? props.onAutosave : undefined
  const id = React.useId()
  const { draft, change, reset } = useDraft(toDraft(account), {
    isEqual: isSameField,
  })
  const { name, kind, last4, debitCards } = draft
  const nextCardKey = React.useRef(FIRST_ADDED_CARD_KEY)
  /* Only a row that the user adds takes focus, not the saved rows when the form opens */
  const [addedCardKey, setAddedCardKey] = React.useState<number | null>(null)
  const [isSubmitted, setIsSubmitted] = React.useState(false)

  const issuers = getIssuersForKind(kind)
  const fundingAccounts = accounts.filter(
    (a) => a._id !== account?._id && canFundWallet(a.kind)
  )

  /* Derive the values from the kind, so a kind change does not erase the choice of the user */
  function getShown(d: Draft) {
    const kindIssuers = getIssuersForKind(d.kind)
    const cards = hasDebitCards(d.kind) ? d.debitCards : []
    return {
      issuer: d.issuer && kindIssuers.includes(d.issuer) ? d.issuer : null,
      network: hasNetwork(d.kind) ? d.network : null,
      funding:
        d.kind === "wallet" &&
        fundingAccounts.some((a) => a._id === d.fundingKey)
          ? d.fundingKey
          : NO_ACCOUNT,
      cards,
      cardDigits: cards.map((card) => card.last4.trim()),
    }
  }

  /* Null when a field is not valid */
  function toValues(d: Draft): AccountFormValues | null {
    const shown = getShown(d)
    const digits = d.last4.trim()
    if (!d.name.trim()) return null
    if (hasLast4(d.kind) && !LAST4_PATTERN.test(digits)) return null
    if (shown.cards.some((_, index) => isCardInvalid(shown.cardDigits, index)))
      return null
    return {
      name: d.name.trim(),
      kind: d.kind,
      last4: hasLast4(d.kind) ? digits : undefined,
      issuer: shown.issuer,
      network: shown.network,
      debitCards: shown.cards.map((card, index) => ({
        last4: shown.cardDigits[index],
        ...(card.network && { network: card.network }),
      })),
      fundingAccountId: shown.funding === NO_ACCOUNT ? null : shown.funding,
    }
  }

  const {
    issuer: shownIssuer,
    network: shownNetwork,
    funding: shownFunding,
    cards: shownCards,
    cardDigits,
  } = getShown(draft)

  const isNameInvalid = isSubmitted && !name.trim()
  const isLast4Invalid =
    isSubmitted && hasLast4(kind) && !LAST4_PATTERN.test(last4.trim())

  function save(next: Draft) {
    if (!onAutosave) return
    const values = toValues(next)
    if (!values) {
      setIsSubmitted(true)
      return
    }
    if (isSameJson(values, toValues(toDraft(account)))) return
    onAutosave(values).catch(reset)
  }

  /* A choice saves at once. A text field saves on blur. */
  function update(patch: Partial<Draft>) {
    change(patch)
    save({ ...draft, ...patch })
  }

  const commitProps = onAutosave ? getCommitProps(() => save(draft)) : {}

  function withCard(key: number, patch: Partial<DebitCardRow>) {
    return debitCards.map((card) =>
      card.key === key ? { ...card, ...patch } : card
    )
  }

  /* A new row is empty, so it saves only when the user types its digits */
  function addCard() {
    const key = nextCardKey.current++
    change({ debitCards: [...debitCards, { key, last4: "", network: null }] })
    setAddedCardKey(key)
  }

  function removeCard(key: number) {
    update({ debitCards: debitCards.filter((card) => card.key !== key) })
  }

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
    if (!("onSubmit" in props)) return
    setIsSubmitted(true)
    const values = toValues(draft)
    if (values) props.onSubmit(values)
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
            onChange={(e) => change({ name: e.target.value })}
            {...commitProps}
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
            onValueChange={(next) => update({ kind: next })}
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
              onValueChange={(next) =>
                update({ issuer: next === NONE ? null : next })
              }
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
              onValueChange={(next) =>
                update({ network: next === NONE ? null : next })
              }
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
              onValueChange={(next) => update({ fundingKey: next })}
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
              onChange={(e) => change({ last4: e.target.value })}
              {...commitProps}
              aria-invalid={isLast4Invalid}
            />
            {isLast4Invalid && (
              <p className="text-xs text-destructive">Enter 4 digits.</p>
            )}
          </div>
        )}

        {hasDebitCards(kind) && (
          <div className="flex flex-col gap-2">
            <span className={labelClass}>Debit cards</span>
            {shownCards.map((card, index) => {
              const showError = isSubmitted && isCardInvalid(cardDigits, index)
              return (
                <div key={card.key} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <Input
                      aria-label={`Debit card ${index + 1}, last 4 digits`}
                      inputMode="numeric"
                      placeholder="Last 4"
                      maxLength={4}
                      className="w-24 shrink-0"
                      autoFocus={card.key === addedCardKey}
                      value={card.last4}
                      onChange={(e) =>
                        change({
                          debitCards: withCard(card.key, {
                            last4: e.target.value,
                          }),
                        })
                      }
                      {...commitProps}
                      aria-invalid={showError}
                    />
                    <div className="min-w-0 flex-1">
                      <ItemSelect
                        label={`Debit card ${index + 1}, network`}
                        items={networkItems}
                        value={card.network ?? NONE}
                        onValueChange={(next) =>
                          update({
                            debitCards: withCard(card.key, {
                              network: next === NONE ? null : next,
                            }),
                          })
                        }
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove debit card ${index + 1}`}
                      onClick={() => removeCard(card.key)}
                    >
                      <XIcon />
                    </Button>
                  </div>
                  {showError && (
                    <p className="text-xs text-destructive">
                      {LAST4_PATTERN.test(cardDigits[index])
                        ? "This card is already in the list."
                        : "Enter 4 digits."}
                    </p>
                  )}
                </div>
              )
            })}
            {shownCards.length < MAX_DEBIT_CARDS && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                onClick={addCard}
              >
                <PlusIcon data-icon="inline-start" />
                Add Debit Card
              </Button>
            )}
            <p className="text-xs text-muted-foreground">
              Optional. Record the spend of these cards on this account.
            </p>
          </div>
        )}
      </div>

      {"onSubmit" in props && (
        <div className="mt-auto border-t p-4">
          <Button type="submit" disabled={props.isPending} className="w-full">
            {props.isPending && <Spinner />}
            {props.submitLabel}
          </Button>
        </div>
      )}
    </form>
  )
}
