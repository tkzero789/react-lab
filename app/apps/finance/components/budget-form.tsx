"use client"

/* Form for a budget name, icon, color, and optional monthly limit */

import React from "react"
import { Button } from "@/components/ui/button"
import { ColorPicker } from "@/components/ui/color-picker"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"
import { getCommitProps, isSameJson, useDraft } from "@/hooks/use-draft"
import { MAX_NAME_LENGTH, type BudgetIcon } from "@/types/finance"
import type { Tint } from "@/types/tint"
import { getBudgetIcon, getBudgetTint } from "../lib/budget-icons"
import { centsToText, parseCents } from "../lib/money"
import type { Budget } from "../lib/transactions"
import BudgetIconPicker from "./budget-icon-picker"

export type BudgetFormValues = {
  name: string
  monthlyLimitCents?: number
  icon: BudgetIcon
  color: Tint
}

type Props = { budget?: Budget } & (
  | {
      onSubmit: (values: BudgetFormValues) => void
      submitLabel: string
      isPending?: boolean
    }
  | {
      /* Saves each valid change, so the form has no submit button. A rejected save resets the draft. */
      onAutosave: (values: BudgetFormValues) => Promise<unknown>
    }
)

type Draft = {
  name: string
  icon: BudgetIcon
  color: Tint
  limit: string
}

function toDraft(budget: Budget | undefined): Draft {
  return {
    name: budget?.name ?? "",
    icon: getBudgetIcon(budget?.icon),
    color: getBudgetTint(budget?.color),
    limit: budget?.monthlyLimitCents
      ? centsToText(budget.monthlyLimitCents)
      : "",
  }
}

/* An empty limit means no limit. Null means the limit is not valid. */
function toLimitCents(limit: string) {
  return limit.trim() ? parseCents(limit) : undefined
}

/* Null when a field is not valid */
function toValues(draft: Draft): BudgetFormValues | null {
  const name = draft.name.trim()
  const monthlyLimitCents = toLimitCents(draft.limit)
  if (!name || monthlyLimitCents === null) return null
  return { name, monthlyLimitCents, icon: draft.icon, color: draft.color }
}

export default function BudgetForm(props: Props) {
  const { budget } = props
  const onAutosave = "onAutosave" in props ? props.onAutosave : undefined
  const id = React.useId()
  const { draft, change, reset } = useDraft(toDraft(budget))
  const [isSubmitted, setIsSubmitted] = React.useState(false)

  const isNameInvalid = isSubmitted && !draft.name.trim()
  const isLimitInvalid = isSubmitted && toLimitCents(draft.limit) === null

  function save(next: Draft) {
    if (!onAutosave) return
    const values = toValues(next)
    if (!values) {
      setIsSubmitted(true)
      return
    }
    if (isSameJson(values, toValues(toDraft(budget)))) return
    onAutosave(values).catch(reset)
  }

  /* A choice saves at once. A text field saves on blur. */
  function update(patch: Partial<Draft>) {
    change(patch)
    save({ ...draft, ...patch })
  }

  const commitProps = onAutosave ? getCommitProps(() => save(draft)) : {}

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
          <label htmlFor={`${id}-name`} className="text-sm font-medium">
            Name
          </label>
          <div className="flex gap-2">
            <BudgetIconPicker
              icon={draft.icon}
              color={draft.color}
              onIconChange={(icon) => update({ icon })}
            />
            <Input
              id={`${id}-name`}
              placeholder="e.g. Groceries"
              maxLength={MAX_NAME_LENGTH}
              value={draft.name}
              onChange={(e) => change({ name: e.target.value })}
              {...commitProps}
              aria-invalid={isNameInvalid}
            />
          </div>
          {isNameInvalid && (
            <p className="text-xs text-destructive">Give the budget a name.</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <span id={`${id}-color`} className="text-sm font-medium">
            Color
          </span>
          <ColorPicker
            value={draft.color}
            onValueChange={(color) => update({ color })}
            aria-labelledby={`${id}-color`}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-limit`} className="text-sm font-medium">
            Monthly limit
          </label>
          <InputGroup>
            <InputGroupAddon>$</InputGroupAddon>
            <InputGroupInput
              id={`${id}-limit`}
              inputMode="decimal"
              placeholder="No limit"
              value={draft.limit}
              onChange={(e) => change({ limit: e.target.value })}
              {...commitProps}
              aria-invalid={isLimitInvalid}
            />
          </InputGroup>
          {isLimitInvalid ? (
            <p className="text-xs text-destructive">
              Enter an amount more than zero, or leave it empty.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Optional. The budget shows a warning when spending goes over it.
            </p>
          )}
        </div>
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
