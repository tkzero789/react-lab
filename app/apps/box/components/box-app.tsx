"use client"

/* Box app with the item lists and boxes on the left, a list of items in the middle, and the selected item, the box settings, or the tags on the right */

import { Id } from "@/convex/_generated/dataModel"
import { useQuery } from "@tanstack/react-query"
import { MousePointerClickIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"
import React from "react"
import SidePanel from "@/components/layout/side-panel"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { Kbd } from "@/components/ui/kbd"
import Loader from "@/components/ui/loader"
import { MIN_WIDTH, useMediaQuery } from "@/hooks/use-media-query"
import { boxQueries } from "@/lib/query-options"
import { MAX_ITEMS } from "@/types/box"
import BoxItems from "./box-items"
import BoxMenu from "./box-menu"
import BoxNav from "./box-nav"
import BoxPanel from "./box-panel"
import ItemPanel from "./item-panel"
import TagsPanel from "./tags-panel"
import type { BoxDetail, BoxSummary, Item, ItemScope } from "../types"

/* The list and the selection are in the URL, so a refresh or a shared link opens the same place */
const SCOPE_PARAM = "view"
const SELECTED_PARAM = "sel"

type Selection =
  | { kind: "box" }
  | { kind: "tags" }
  | { kind: "item"; id: Id<"boxItems"> }

type Panel =
  | { kind: "box"; box: BoxDetail }
  | { kind: "tags" }
  | { kind: "item"; item: Item }

function encodeSelection(selection: Selection) {
  return selection.kind === "item" ? `item:${selection.id}` : selection.kind
}

function decodeSelection(value: string | null): Selection | null {
  if (value === "box" || value === "tags") return { kind: value }
  const [kind, id] = value?.split(":") ?? []
  if (kind === "item" && id) return { kind, id: id as Id<"boxItems"> }
  return null
}

/* Without a list in the URL, show all items */
function decodeScope(value: string | null): ItemScope {
  return (value as ItemScope | null) ?? "all"
}

function boxIdOf(scope: ItemScope) {
  return scope === "all" || scope === "unboxed" ? null : scope
}

/* A selection that points to a deleted or moved item resolves to null, so the panel closes */
function resolvePanel(
  box: BoxDetail | null | undefined,
  items: Item[] | undefined,
  selection: Selection | null
): Panel | null {
  if (!selection) return null
  if (selection.kind === "tags") return { kind: "tags" }
  if (selection.kind === "box") return box ? { kind: "box", box } : null
  const item = items?.find((entry) => entry._id === selection.id)
  return item ? { kind: "item", item } : null
}

/* The History API updates useSearchParams without a server round trip */
function setParams(changes: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search)
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value)
    else params.delete(key)
  }
  const next = params.toString()
  window.history.replaceState(
    null,
    "",
    next ? `?${next}` : window.location.pathname
  )
}

function sortByName(items: BoxSummary[]) {
  return [...items].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  )
}

export default function BoxApp() {
  const { data: boxes = [], isPending: isBoxesPending } = useQuery({
    ...boxQueries.list(),
    select: sortByName,
  })
  const { data: tags = [] } = useQuery(boxQueries.tags())
  const searchParams = useSearchParams()
  const isNavInline = useMediaQuery(MIN_WIDTH.md)
  const isDetailInline = useMediaQuery(MIN_WIDTH.xl)

  const scope = decodeScope(searchParams.get(SCOPE_PARAM))
  const boxId = boxIdOf(scope)
  const { data: box, isPending: isBoxPending } = useQuery(boxQueries.get(boxId))
  const { data: items, isPending: isItemsPending } = useQuery(
    boxQueries.items(scope)
  )
  const selectedParam = searchParams.get(SELECTED_PARAM)
  const selection = React.useMemo(
    () => decodeSelection(selectedParam),
    [selectedParam]
  )
  /* lastPanel compares by reference. A new panel object on each render loops forever. */
  const panel = React.useMemo(
    () => resolvePanel(box, items, selection),
    [box, items, selection]
  )

  const [isNavOpen, setIsNavOpen] = React.useState(false)
  const [isCreating, setIsCreating] = React.useState(false)

  /* A sheet must not open again when the window becomes narrow */
  if (isNavInline && isNavOpen) setIsNavOpen(false)

  /* A closing sheet stays on screen after the URL clears, so it keeps the last content */
  const [lastPanel, setLastPanel] = React.useState(panel)
  if (panel && panel !== lastPanel) setLastPanel(panel)
  const shownPanel = isDetailInline ? panel : (panel ?? lastPanel)

  /* The tags panel counts the uses of each tag over every item, so it reads all items only while it is open */
  const { data: allItems = [] } = useQuery({
    ...boxQueries.items("all"),
    enabled: shownPanel?.kind === "tags",
  })

  /* Only the All items list holds every item. The server checks the limit for the other lists. */
  const canAdd = scope !== "all" || (items?.length ?? 0) < MAX_ITEMS

  function selectScope(next: ItemScope) {
    setIsNavOpen(false)
    setIsCreating(false)
    setParams({
      [SCOPE_PARAM]: next === "all" ? null : next,
      [SELECTED_PARAM]: null,
    })
  }

  function select(next: Selection) {
    setParams({ [SELECTED_PARAM]: encodeSelection(next) })
  }

  function closePanel() {
    setParams({ [SELECTED_PARAM]: null })
  }

  /* A sheet covers the items, so a new item opens in the panel only when the panel is a column */
  function handleAdded(id: Id<"boxItems">) {
    if (isDetailInline) select({ kind: "item", id })
  }

  if (isBoxesPending) return <Loader />

  function renderMiddle() {
    if (boxId) {
      if (isBoxPending) return <Loader />
      if (!box) {
        return (
          <Empty className="p-6 md:p-8">
            <EmptyHeader>
              <EmptyTitle>Box not found</EmptyTitle>
              <EmptyDescription>
                It was deleted, or the link is not correct.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )
      }
    }
    if (isItemsPending || !items) return <Loader />
    return (
      <BoxItems
        key={scope}
        scope={scope}
        box={box ?? null}
        boxes={boxes}
        items={items}
        tags={tags}
        canAdd={canAdd}
        selectedItemId={panel?.kind === "item" ? panel.item._id : null}
        openPanel={
          panel?.kind === "box" || panel?.kind === "tags" ? panel.kind : null
        }
        onSelectItem={(id) => select({ kind: "item", id })}
        onSelectScope={selectScope}
        onOpenBox={() => select({ kind: "box" })}
        onOpenTags={() => select({ kind: "tags" })}
        onAdded={handleAdded}
      />
    )
  }

  function renderPanel() {
    if (shownPanel?.kind === "box") {
      return (
        <BoxPanel
          box={shownPanel.box}
          itemCount={items?.length ?? 0}
          onClose={closePanel}
          onDeleted={() =>
            setParams({ [SCOPE_PARAM]: null, [SELECTED_PARAM]: null })
          }
        />
      )
    }
    if (shownPanel?.kind === "tags") {
      return <TagsPanel tags={tags} items={allItems} onClose={closePanel} />
    }
    if (shownPanel?.kind === "item") {
      return (
        <ItemPanel
          key={shownPanel.item._id}
          item={shownPanel.item}
          boxes={boxes}
          tags={tags}
          scope={scope}
          onClose={closePanel}
          onDeleted={closePanel}
        />
      )
    }
    return (
      <Empty className="h-full">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MousePointerClickIcon />
          </EmptyMedia>
          <EmptyTitle>No item selected</EmptyTitle>
          <EmptyDescription>
            Select an item to change its box, picture, and tags.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            Press <Kbd>N</Kbd> to add an item
          </p>
        </EmptyContent>
      </Empty>
    )
  }

  return (
    <div className="grid flex-1 grid-cols-1 md:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[16rem_minmax(22rem,1fr)_minmax(22.5rem,28.75rem)]">
      <SidePanel
        side="left"
        label="Boxes"
        inline={isNavInline}
        open={isNavOpen}
        onOpenChange={(open) => {
          setIsNavOpen(open)
          if (!open) setIsCreating(false)
        }}
      >
        <BoxNav
          boxes={boxes}
          scope={scope}
          onSelect={selectScope}
          isCreating={isCreating}
          onCreatingChange={setIsCreating}
        />
      </SidePanel>

      <section aria-label="Items" className="min-w-0">
        <BoxMenu onOpen={() => setIsNavOpen(true)} />
        {renderMiddle()}
      </section>

      <SidePanel
        side="right"
        label="Details"
        inline={isDetailInline}
        open={panel !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) closePanel()
        }}
      >
        {renderPanel()}
      </SidePanel>
    </div>
  )
}
