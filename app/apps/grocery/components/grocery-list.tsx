"use client"

/* Grocery rows for the middle panel, with the items to buy above the checked ones. Arrow keys move the selection. */

import { Id } from "@/convex/_generated/dataModel"
import GroceryItem from "./grocery-item"
import { formatPrice, Group, Item, sumPrices } from "../lib"

type Props = {
  toBuy: Item[]
  checked: Item[]
  groups: Group[]
  /* The group of the current view. Its rows do not name it. */
  currentGroupId: Id<"groceryGroups"> | null
  /* A sheet takes focus when it opens, so arrow keys select a row only when the panel is a column */
  selectOnArrow: boolean
  selectedId: string | null
  onSelect: (item: Item) => void
  onToggle: (item: Item) => void
}

export default function GroceryList({
  toBuy,
  checked,
  groups,
  currentGroupId,
  selectOnArrow,
  selectedId,
  onSelect,
  onToggle,
}: Props) {
  const items = [...toBuy, ...checked]

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return

    const rows = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-item-id]")
    )
    const index = rows.findIndex((row) => row === document.activeElement)
    if (index === -1) return

    e.preventDefault()
    const next = rows[index + (e.key === "ArrowDown" ? 1 : -1)]
    const item = items.find((i) => i._id === next?.dataset.itemId)
    if (!next || !item) return

    next.focus()
    if (selectOnArrow) onSelect(item)
  }

  function rows(list: Item[]) {
    return (
      <ul className="flex flex-col gap-0.5">
        {list.map((item) => (
          <GroceryItem
            key={item._id}
            item={item}
            groups={groups.filter(
              (g) => g._id !== currentGroupId && item.groupIds.includes(g._id)
            )}
            isSelected={item._id === selectedId}
            onSelect={onSelect}
            onToggle={onToggle}
          />
        ))}
      </ul>
    )
  }

  return (
    <div onKeyDown={handleKeyDown} className="flex flex-col gap-6">
      {toBuy.length > 0 ? (
        <Section title="To buy" items={toBuy}>
          {rows(toBuy)}
        </Section>
      ) : null}
      {checked.length > 0 ? (
        <Section title="Checked" items={checked}>
          {rows(checked)}
        </Section>
      ) : null}
    </div>
  )
}

function Section({
  title,
  items,
  children,
}: {
  title: string
  items: Item[]
  children: React.ReactNode
}) {
  const total = sumPrices(items)

  return (
    <section className="flex flex-col gap-0.5">
      <h3 className="flex items-center gap-2 px-2 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
        <span className="leading-none font-medium tabular-nums">
          {items.length}
        </span>
        {total > 0 ? (
          <span className="ml-auto font-medium tracking-normal normal-case tabular-nums">
            {formatPrice(total)}
          </span>
        ) : null}
      </h3>
      {children}
    </section>
  )
}
