"use client"

/* Always-open row that adds an item to the current view. Enter adds it and keeps focus for the next item. */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { PlusIcon } from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "@/lib/toast"
import { hasDuplicateName, Item, parsePrice } from "../lib"

/* Allows the partial text on the way to a valid price, such as "3." */
const PRICE_INPUT_PATTERN = /^\d*\.?\d{0,2}$/

type Props = {
  items: Item[]
  /* The group of the current view. An item added in another view has no group. */
  groupId: Id<"groceryGroups"> | null
  groupName: string | null
  inputRef: React.Ref<HTMLInputElement>
}

export default function QuickAdd({
  items,
  groupId,
  groupName,
  inputRef,
}: Props) {
  const id = React.useId()
  const [name, setName] = React.useState("")
  const [quantity, setQuantity] = React.useState("")
  const [price, setPrice] = React.useState("")

  const { mutate: addItem } = useMutation({
    mutationFn: useConvexMutation(api.groceryItems.add),
    onError: (error) => toast.error(error.message),
  })

  const trimmedName = name.trim()
  const isDuplicate = trimmedName !== "" && hasDuplicateName(items, trimmedName)

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!trimmedName || isDuplicate) return
    addItem({
      name: trimmedName,
      quantity: quantity.trim() || "1",
      price: parsePrice(price),
      groupIds: groupId ? [groupId] : [],
    })
    setName("")
    setQuantity("")
    setPrice("")
    /* Enter in the quantity or price field still returns to the name for the next item */
    e.currentTarget.querySelector<HTMLInputElement>("input")?.focus()
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key !== "Escape") return
    /* Escape leaves the row, so the N shortcut and arrow keys work again */
    e.preventDefault()
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
      aria-label="Add an item"
      className="flex flex-col gap-1.5"
    >
      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
        <Input
          ref={inputRef}
          aria-label="Item name"
          aria-keyshortcuts="N"
          aria-invalid={isDuplicate || undefined}
          aria-describedby={isDuplicate ? `${id}-error` : undefined}
          placeholder={groupName ? `Add to ${groupName}` : "Add an item"}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          className="min-w-0 basis-full sm:flex-1 sm:basis-auto"
        />
        <Input
          aria-label="Quantity"
          placeholder="Qty"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          autoComplete="off"
          className="w-20 flex-1 sm:flex-none"
        />
        <Input
          aria-label="Price in dollars"
          placeholder="Price"
          inputMode="decimal"
          value={price}
          onChange={(e) => {
            if (PRICE_INPUT_PATTERN.test(e.target.value)) {
              setPrice(e.target.value)
            }
          }}
          autoComplete="off"
          className="w-24 flex-1 text-right tabular-nums sm:flex-none"
        />
        <Button type="submit" disabled={!trimmedName || isDuplicate}>
          <PlusIcon data-icon="inline-start" />
          Add
        </Button>
      </div>
      {isDuplicate ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {trimmedName} is already on your list.
        </p>
      ) : null}
    </form>
  )
}
