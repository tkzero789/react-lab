"use client"

/* Side panel that edits one grocery item. Each change saves at once, so the panel has no Save button. */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { CheckIcon, CircleCheckIcon, RotateCcwIcon } from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import DeleteDialog from "../../components/delete-dialog"
import PanelHeader from "../../components/panel-header"
import { Group, hasDuplicateName, Item, parsePrice } from "../lib"

type ItemPatch = {
  name?: string
  quantity?: string
  price?: number
  groupIds?: Id<"groceryGroups">[]
}

type Props = {
  item: Item
  items: Item[]
  groups: Group[]
  onClose: () => void
  onToggle: (item: Item) => void
}

function priceToText(dollars: number) {
  return dollars > 0 ? dollars.toFixed(2) : ""
}

export default function ItemDetail({
  item,
  items,
  groups,
  onClose,
  onToggle,
}: Props) {
  const id = React.useId()
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)

  const updateItem = useConvexMutation(api.groceryItems.update)
  const {
    mutate: save,
    isPending: isSaving,
    variables,
  } = useMutation({
    /* The update takes every field, so the patch fills in the current values */
    mutationFn: (patch: ItemPatch) =>
      updateItem({
        id: item._id,
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        groupIds: item.groupIds,
        ...patch,
      }),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: removeItem, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.groceryItems.remove),
    onSuccess: () => {
      setIsDeleteOpen(false)
      onClose()
    },
    onError: (error) => toast.error(error.message),
  })

  /* Show the new groups at once. The live query catches up a moment later. */
  const groupIds =
    isSaving && variables?.groupIds ? variables.groupIds : item.groupIds

  const nameField = useCommitOnBlur(item.name, (next) => {
    const name = next.trim()
    if (!name || name === item.name) return false
    if (hasDuplicateName(items, name, item._id)) {
      toast.error(`${name} is already on your list`)
      return false
    }
    save({ name })
  })

  const quantityField = useCommitOnBlur(item.quantity, (next) => {
    const quantity = next.trim() || "1"
    if (quantity === item.quantity) return false
    save({ quantity })
  })

  const priceField = useCommitOnBlur(priceToText(item.price), (next) => {
    const price = parsePrice(next)
    if (price === item.price) return false
    save({ price })
  })

  function toggleGroup(groupId: Id<"groceryGroups">) {
    save({
      groupIds: groupIds.includes(groupId)
        ? groupIds.filter((g) => g !== groupId)
        : [...groupIds, groupId],
    })
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PanelHeader
        title="Item"
        deleteLabel="Delete item"
        onDelete={() => setIsDeleteOpen(true)}
        onClose={onClose}
        actions={
          <Button variant="outline" size="sm" onClick={() => onToggle(item)}>
            {item.checked ? (
              <RotateCcwIcon data-icon="inline-start" />
            ) : (
              <CircleCheckIcon data-icon="inline-start" />
            )}
            {item.checked ? "Uncheck" : "Check off"}
          </Button>
        }
      />

      <div>
        <label htmlFor={`${id}-name`} className="sr-only">
          Item name
        </label>
        <textarea
          id={`${id}-name`}
          rows={1}
          {...nameField}
          className="-mx-2.5 field-sizing-content w-[calc(100%+1.25rem)] resize-none rounded-md bg-transparent px-2.5 py-1.5 text-xl leading-snug font-medium outline-none hover:bg-button-ghost-hover focus-visible:bg-input focus-visible:ring-1 focus-visible:ring-ring active:bg-button-ghost-hover"
        />
      </div>

      <dl className="grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-x-4 gap-y-5">
        <dt className="pt-1.5 text-sm text-muted-foreground">
          <label htmlFor={`${id}-quantity`}>Quantity</label>
        </dt>
        <dd>
          <Input
            id={`${id}-quantity`}
            placeholder="1"
            autoComplete="off"
            {...quantityField}
            className="w-32"
          />
        </dd>

        <dt className="pt-1.5 text-sm text-muted-foreground">
          <label htmlFor={`${id}-price`}>Price</label>
        </dt>
        <dd>
          <Input
            id={`${id}-price`}
            placeholder="0.00"
            inputMode="decimal"
            autoComplete="off"
            {...priceField}
            className="w-32 tabular-nums"
          />
        </dd>

        <dt id={`${id}-groups`} className="pt-1 text-sm text-muted-foreground">
          Groups
        </dt>
        <dd>
          {groups.length > 0 ? (
            <ul
              aria-labelledby={`${id}-groups`}
              className="flex flex-wrap gap-1.5"
            >
              {groups.map((group) => {
                const isOn = groupIds.includes(group._id)
                return (
                  <li key={group._id}>
                    <Button
                      variant={isOn ? "default" : "muted"}
                      size="sm"
                      aria-pressed={isOn}
                      onClick={() => toggleGroup(group._id)}
                    >
                      {isOn ? <CheckIcon data-icon="inline-start" /> : null}
                      {group.name}
                    </Button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="pt-1 text-sm text-muted-foreground">
              No groups yet. Add one in the left panel.
            </p>
          )}
        </dd>
      </dl>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={`Delete ${item.name}?`}
        description="It leaves your list and every group."
        isPending={isDeleting}
        onConfirm={() => removeItem({ id: item._id })}
      />
    </div>
  )
}
