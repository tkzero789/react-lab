"use client"

/* Middle panel of the box app with the items of one box, the search, and the tag filter */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import {
  PackageIcon,
  PackageOpenIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  Settings2Icon,
  ShirtIcon,
} from "lucide-react"
import React from "react"
import { badgeVariants } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Kbd } from "@/components/ui/kbd"
import { Toggle } from "@/components/ui/toggle"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { MAX_ITEMS_PER_BOX, MAX_NAME_LENGTH } from "@/types/box"
import BoxPicture from "./box-picture"
import NameInput from "../../components/name-input"
import type { BoxDetail, Item, Tag } from "../types"

const NEW_ITEM_KEY = "n"

type Props = {
  box: BoxDetail
  selectedItemId: Id<"boxItems"> | null
  isBoxSelected: boolean
  onSelectItem: (id: Id<"boxItems">) => void
  onOpenBox: () => void
  /* The parent decides if the new item opens in the side panel */
  onAdded: (id: Id<"boxItems">) => void
}

/* A letter key must still type text and must not act behind an open dialog */
function ignoresShortcut(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
      target.closest('[role="dialog"], [role="alertdialog"]') !== null)
  )
}

function byName<T extends { name: string }>(a: T, b: T) {
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
}

export default function BoxItems({
  box,
  selectedItemId,
  isBoxSelected,
  onSelectItem,
  onOpenBox,
  onAdded,
}: Props) {
  const [isAdding, setIsAdding] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [filterIds, setFilterIds] = React.useState<Id<"boxTags">[]>([])
  const newButtonRef = React.useRef<HTMLButtonElement>(null)

  const tags = React.useMemo(() => [...box.tags].sort(byName), [box.tags])
  const tagsById = React.useMemo(
    () => new Map(tags.map((tag) => [tag._id, tag])),
    [tags]
  )
  /* A deleted tag drops out of the filter without an effect */
  const activeFilterIds = filterIds.filter((id) => tagsById.has(id))
  const query = search.trim().toLowerCase()
  const isFiltered = activeFilterIds.length > 0 || query !== ""

  const items = box.items
    .filter(
      (item) =>
        activeFilterIds.every((id) => item.tagIds.includes(id)) &&
        item.name.toLowerCase().includes(query)
    )
    .sort(byName)

  const { mutate: createItem } = useMutation({
    mutationFn: useConvexMutation(api.boxItems.create),
    onSuccess: (id: Id<"boxItems">) => onAdded(id),
    onError: (error) => toast.error(error.message),
  })

  const isFull = box.items.length >= MAX_ITEMS_PER_BOX

  function startAdding() {
    if (isFull) return
    /* A search can hide the new item, so it clears. The tag filter stays, because the new item gets its tags. */
    setSearch("")
    setIsAdding(true)
  }

  function toggleFilter(id: Id<"boxTags">) {
    setFilterIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    )
  }

  function clearFilters() {
    setSearch("")
    setFilterIds([])
  }

  /* An Effect Event reads the latest state, so the listener subscribes once */
  const onNewKey = React.useEffectEvent(startAdding)

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== NEW_ITEM_KEY ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented ||
        ignoresShortcut(event.target)
      ) {
        return
      }
      event.preventDefault()
      onNewKey()
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  const itemCount = box.items.length

  return (
    <div className="flex flex-col gap-4 p-4 pt-0 md:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <BoxPicture
            file={box.pictureFile}
            icon={PackageIcon}
            sizes="40px"
            iconClassName="size-5"
            className="size-10 shrink-0 rounded-md"
          />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold">{box.name}</h1>
            <p className="text-sm text-muted-foreground tabular-nums">
              {itemCount === 1 ? "1 item" : `${itemCount} items`}
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant={isBoxSelected ? "muted" : "ghost"}
                  size="icon"
                  aria-label="Box settings"
                  onClick={onOpenBox}
                />
              }
            >
              <Settings2Icon />
            </TooltipTrigger>
            <TooltipContent>Box settings</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  ref={newButtonRef}
                  variant={isAdding ? "muted" : "ghost"}
                  size="icon"
                  aria-label="New item"
                  aria-keyshortcuts="N"
                  disabled={isFull}
                  onClick={startAdding}
                />
              }
            >
              <PlusIcon />
            </TooltipTrigger>
            <TooltipContent>
              New item
              <Kbd>N</Kbd>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

      {itemCount > 0 || tags.length > 0 ? (
        <div className="flex flex-col gap-3">
          {itemCount > 0 ? (
            <InputGroup className="max-w-sm">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                aria-label="Search items"
                placeholder="Search items"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && search) {
                    /* The first Escape clears the search. It must not also close a sheet. */
                    e.stopPropagation()
                    setSearch("")
                  }
                }}
              />
            </InputGroup>
          ) : null}
          {tags.length > 0 ? (
            <div
              role="group"
              aria-label="Filter by tag"
              className="flex flex-wrap items-center gap-1.5"
            >
              {tags.map((tag) => (
                <Toggle
                  key={tag._id}
                  variant="outline"
                  size="sm"
                  pressed={activeFilterIds.includes(tag._id)}
                  onPressedChange={() => toggleFilter(tag._id)}
                  className="rounded-full"
                >
                  {tag.name}
                </Toggle>
              ))}
              {activeFilterIds.length > 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFilterIds([])}
                  className="text-muted-foreground"
                >
                  Clear
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {isAdding ? (
        <NameInput
          label="New item name"
          placeholder="Item name"
          maxLength={MAX_NAME_LENGTH}
          keepOpen
          onSubmit={(name) =>
            createItem({ boxId: box._id, name, tagIds: activeFilterIds })
          }
          onClose={() => {
            setIsAdding(false)
            /* Focus falls to the body when the input unmounts. Do not take it from a control the user clicked. */
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) {
                newButtonRef.current?.focus()
              }
            })
          }}
          className="max-w-sm"
        />
      ) : null}

      {items.length > 0 ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
          {items.map((item) => (
            <ItemCard
              key={item._id}
              item={item}
              tagsById={tagsById}
              isSelected={item._id === selectedItemId}
              onSelect={() => onSelectItem(item._id)}
            />
          ))}
        </ul>
      ) : isFiltered ? (
        <Empty className="p-6 md:p-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchXIcon />
            </EmptyMedia>
            <EmptyTitle>No items match</EmptyTitle>
            <EmptyDescription>
              Try another search, or turn off a tag.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          </EmptyContent>
        </Empty>
      ) : isAdding ? null : (
        <Empty className="p-6 md:p-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <PackageOpenIcon />
            </EmptyMedia>
            <EmptyTitle>This box is empty</EmptyTitle>
            <EmptyDescription>
              Add what you put in it. Give each item a picture and tags, so you
              can find it later.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" onClick={startAdding}>
              <PlusIcon data-icon="inline-start" />
              New item
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </div>
  )
}

function ItemCard({
  item,
  tagsById,
  isSelected,
  onSelect,
}: {
  item: Item
  tagsById: Map<Id<"boxTags">, Tag>
  isSelected: boolean
  onSelect: () => void
}) {
  const tags = item.tagIds
    .flatMap((id) => {
      const tag = tagsById.get(id)
      return tag ? [tag] : []
    })
    .sort(byName)

  return (
    <li>
      <button
        type="button"
        data-item-id={item._id}
        aria-current={isSelected ? "true" : undefined}
        onClick={onSelect}
        className={cn(
          "flex w-full pressable flex-col gap-2 rounded-md p-1.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isSelected
            ? "bg-muted"
            : "hover:bg-button-ghost-hover active:bg-button-ghost-hover"
        )}
      >
        <BoxPicture
          file={item.pictureFile}
          icon={ShirtIcon}
          sizes="(min-width: 80rem) 12rem, (min-width: 48rem) 25vw, 50vw"
          className={cn(
            "aspect-square w-full rounded-sm",
            !item.pictureFile?.url && "border"
          )}
        />
        <span className="flex min-w-0 flex-col gap-1.5 px-0.5 pb-0.5">
          <span className="truncate text-sm font-medium">{item.name}</span>
          {tags.length > 0 ? (
            <span className="flex flex-wrap gap-1">
              {tags.map((tag) => (
                <span
                  key={tag._id}
                  className={cn(
                    badgeVariants({ variant: "outline" }),
                    "max-w-full truncate px-1.5 font-normal text-muted-foreground"
                  )}
                >
                  {tag.name}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </button>
    </li>
  )
}
