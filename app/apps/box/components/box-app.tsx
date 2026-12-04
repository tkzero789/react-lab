"use client"

/* Box app with the boxes on the left, the items of a box in the middle, and the selected item or the box settings on the right */

import { Id } from "@/convex/_generated/dataModel"
import { useQuery } from "@tanstack/react-query"
import { MousePointerClickIcon, PackageIcon, PlusIcon } from "lucide-react"
import { useSearchParams } from "next/navigation"
import React from "react"
import SidePanel from "@/components/layout/side-panel"
import { Button } from "@/components/ui/button"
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
import BoxItems from "./box-items"
import BoxMenu from "./box-menu"
import BoxNav from "./box-nav"
import BoxPanel from "./box-panel"
import ItemPanel from "./item-panel"
import type { BoxDetail, BoxSummary, Item } from "../types"

/* The box and the selection are in the URL, so a refresh or a shared link opens the same place */
const BOX_PARAM = "box"
const SELECTED_PARAM = "sel"

type Selection = { kind: "box" } | { kind: "item"; id: Id<"boxItems"> }

type Panel =
  | { kind: "box"; box: BoxDetail }
  | { kind: "item"; item: Item; box: BoxDetail }

function encodeSelection(selection: Selection) {
  return selection.kind === "box" ? "box" : `item:${selection.id}`
}

function decodeSelection(value: string | null): Selection | null {
  if (value === "box") return { kind: "box" }
  const [kind, id] = value?.split(":") ?? []
  if (kind === "item" && id) return { kind, id: id as Id<"boxItems"> }
  return null
}

/* A selection that points to a deleted item resolves to null, so the panel closes */
function resolvePanel(
  box: BoxDetail | null | undefined,
  selection: Selection | null
): Panel | null {
  if (!box || !selection) return null
  if (selection.kind === "box") return { kind: "box", box }
  const item = box.items.find((entry) => entry._id === selection.id)
  return item ? { kind: "item", item, box } : null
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
  const searchParams = useSearchParams()
  const isNavInline = useMediaQuery(MIN_WIDTH.md)
  const isDetailInline = useMediaQuery(MIN_WIDTH.xl)

  /* Without a box in the URL, show the first box */
  const boxId =
    (searchParams.get(BOX_PARAM) as Id<"boxes"> | null) ?? boxes[0]?._id ?? null
  const { data: box, isPending: isBoxPending } = useQuery(boxQueries.get(boxId))
  const selectedParam = searchParams.get(SELECTED_PARAM)
  const selection = React.useMemo(
    () => decodeSelection(selectedParam),
    [selectedParam]
  )
  /* lastPanel compares by reference. A new panel object on each render loops forever. */
  const panel = React.useMemo(
    () => resolvePanel(box, selection),
    [box, selection]
  )

  const [isNavOpen, setIsNavOpen] = React.useState(false)
  const [isCreating, setIsCreating] = React.useState(false)

  /* A sheet must not open again when the window becomes narrow */
  if (isNavInline && isNavOpen) setIsNavOpen(false)

  /* A closing sheet stays on screen after the URL clears, so it keeps the last content */
  const [lastPanel, setLastPanel] = React.useState(panel)
  if (panel && panel !== lastPanel) setLastPanel(panel)
  const shownPanel = isDetailInline ? panel : (panel ?? lastPanel)

  function selectBox(id: Id<"boxes">) {
    setIsNavOpen(false)
    setIsCreating(false)
    setParams({ [BOX_PARAM]: id, [SELECTED_PARAM]: null })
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

  function startCreating() {
    setIsCreating(true)
    if (!isNavInline) setIsNavOpen(true)
  }

  if (isBoxesPending) return <Loader />

  function renderMiddle() {
    if (!boxId) {
      return (
        <Empty className="p-6 md:p-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageIcon />
            </EmptyMedia>
            <EmptyTitle>Add your first box</EmptyTitle>
            <EmptyDescription>
              Make a box for each storage box or suitcase. Then list what is in
              it, with a picture and tags for each item.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={startCreating}>
              <PlusIcon data-icon="inline-start" />
              New box
            </Button>
          </EmptyContent>
        </Empty>
      )
    }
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
    return (
      <BoxItems
        key={box._id}
        box={box}
        selectedItemId={panel?.kind === "item" ? panel.item._id : null}
        isBoxSelected={panel?.kind === "box"}
        onSelectItem={(id) => select({ kind: "item", id })}
        onOpenBox={() => select({ kind: "box" })}
        onAdded={handleAdded}
      />
    )
  }

  function renderPanel() {
    if (shownPanel?.kind === "box") {
      return (
        <BoxPanel
          box={shownPanel.box}
          onClose={closePanel}
          onDeleted={() =>
            setParams({ [BOX_PARAM]: null, [SELECTED_PARAM]: null })
          }
        />
      )
    }
    if (shownPanel?.kind === "item") {
      return (
        <ItemPanel
          key={shownPanel.item._id}
          item={shownPanel.item}
          box={shownPanel.box}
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
            Select an item to change its picture and tags.
          </EmptyDescription>
        </EmptyHeader>
        {box ? (
          <EmptyContent>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              Press <Kbd>N</Kbd> to add an item
            </p>
          </EmptyContent>
        ) : null}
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
          selectedId={boxId}
          onSelect={selectBox}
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
