"use client"

/* Compact grocery row. The circle checks the item off. A click on the row opens the item in the side panel. */

import { CheckIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatPrice, Group, Item } from "../lib"

type Props = {
  item: Item
  /* The groups to name on the row. The current group is left out. */
  groups: Group[]
  isSelected: boolean
  onSelect: (item: Item) => void
  onToggle: (item: Item) => void
}

export default function GroceryItem({
  item,
  groups,
  isSelected,
  onSelect,
  onToggle,
}: Props) {
  const meta = [
    item.quantity !== "1" ? `Qty ${item.quantity}` : null,
    groups.length > 0 ? groups.map((g) => g.name).join(", ") : null,
  ].filter((part) => part !== null)

  return (
    <li
      className={cn(
        "flex items-center gap-1 rounded-md pr-2 transition-colors",
        isSelected
          ? "bg-muted"
          : "hover:bg-button-ghost-hover active:bg-button-ghost-hover"
      )}
    >
      <button
        type="button"
        onClick={() => onToggle(item)}
        aria-pressed={item.checked}
        aria-label={
          item.checked ? `Uncheck “${item.name}”` : `Check “${item.name}”`
        }
        className="group/toggle flex size-9 shrink-0 pressable items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            "flex size-4.5 items-center justify-center rounded-full border-[1.5px] border-ring transition-colors group-hover/toggle:border-foreground group-active/toggle:border-foreground",
            item.checked && "border-brand bg-brand text-brand-foreground"
          )}
        >
          {item.checked ? (
            <CheckIcon className="size-3" strokeWidth={3} />
          ) : null}
        </span>
      </button>

      <button
        type="button"
        data-item-id={item._id}
        aria-current={isSelected ? "true" : undefined}
        onClick={() => onSelect(item)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={cn(
              "truncate text-sm font-medium",
              item.checked &&
                "text-muted-foreground line-through decoration-ring"
            )}
          >
            {item.emoji ? (
              <span aria-hidden className="mr-1.5">
                {item.emoji}
              </span>
            ) : null}
            {item.name}
          </span>
          {meta.length > 0 ? (
            <span className="truncate text-xs text-muted-foreground">
              {meta.join(" · ")}
            </span>
          ) : null}
        </span>
        {item.price > 0 ? (
          <span
            className={cn(
              "shrink-0 text-sm tabular-nums",
              item.checked && "text-muted-foreground"
            )}
          >
            {formatPrice(item.price)}
          </span>
        ) : null}
      </button>
    </li>
  )
}
