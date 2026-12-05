"use client"

/* Middle panel of the box app with a list of items, the list switch, the search, the tag filter, and the select mode */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import {
  CheckIcon,
  FolderInputIcon,
  LayersIcon,
  ListChecksIcon,
  PackageIcon,
  PackageOpenIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  Settings2Icon,
  ShirtIcon,
  TagsIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import React from "react"
import { badgeVariants } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { Separator } from "@/components/ui/separator"
import { Toggle } from "@/components/ui/toggle"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { MAX_ITEMS, MAX_NAME_LENGTH } from "@/types/box"
import BoxPicture from "./box-picture"
import DeleteDialog from "../../components/delete-dialog"
import NameInput from "../../components/name-input"
import type { BoxDetail, BoxSummary, Item, ItemScope, Tag } from "../types"

const NEW_ITEM_KEY = "n"

type Props = {
  scope: ItemScope
  /* The box of the scope. It is null for All items and Unboxed. */
  box: BoxDetail | null
  boxes: BoxSummary[]
  items: Item[]
  tags: Tag[]
  /* The parent checks the limit, because the list of one scope does not hold every item */
  canAdd: boolean
  selectedItemId: Id<"boxItems"> | null
  openPanel: "box" | "tags" | null
  onSelectItem: (id: Id<"boxItems">) => void
  onSelectScope: (scope: ItemScope) => void
  onOpenBox: () => void
  onOpenTags: () => void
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

function countItems(count: number) {
  return count === 1 ? "1 item" : `${count} items`
}

export default function BoxItems({
  scope,
  box,
  boxes,
  items: allItems,
  tags: allTags,
  canAdd,
  selectedItemId,
  openPanel,
  onSelectItem,
  onSelectScope,
  onOpenBox,
  onOpenTags,
  onAdded,
}: Props) {
  const [isAdding, setIsAdding] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [filterIds, setFilterIds] = React.useState<Id<"boxTags">[]>([])
  const [isSelecting, setIsSelecting] = React.useState(false)
  const [checkedIds, setCheckedIds] = React.useState<Id<"boxItems">[]>([])
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)
  const newButtonRef = React.useRef<HTMLButtonElement>(null)

  const boxNames = React.useMemo(
    () => new Map(boxes.map((entry) => [entry._id, entry.name])),
    [boxes]
  )
  const tagsById = React.useMemo(
    () => new Map(allTags.map((tag) => [tag._id, tag])),
    [allTags]
  )
  /* A deleted tag drops out of the filter without an effect */
  const activeFilterIds = filterIds.filter((id) => tagsById.has(id))
  /* Tags are shared by all boxes. The filter shows only the tags on this list. */
  const filterTags = allTags
    .filter(
      (tag) =>
        activeFilterIds.includes(tag._id) ||
        allItems.some((item) => item.tagIds.includes(tag._id))
    )
    .sort(byName)
  const query = search.trim().toLowerCase()
  const isFiltered = activeFilterIds.length > 0 || query !== ""

  const items = allItems
    .filter(
      (item) =>
        activeFilterIds.every((id) => item.tagIds.includes(id)) &&
        item.name.toLowerCase().includes(query)
    )
    .sort(byName)

  /* A deleted or moved item drops out of the selection without an effect */
  const checked = checkedIds.filter((id) =>
    allItems.some((item) => item._id === id)
  )
  const isAllChecked =
    items.length > 0 && items.every((item) => checked.includes(item._id))

  const { mutate: createItem } = useMutation({
    mutationFn: useConvexMutation(api.boxItems.create),
    onSuccess: (id: Id<"boxItems">) => onAdded(id),
    onError: (error) => toast.error(error.message),
  })

  const move = useConvexMutation(api.boxItems.move)
  const { mutate: moveItems, isPending: isMoving } = useMutation({
    mutationFn: (args: FunctionArgs<typeof api.boxItems.move>) => move(args),
    onSuccess: (_, { ids, boxId }) => {
      const place = boxId ? boxNames.get(boxId) : "Unboxed"
      toast.success(`Moved ${countItems(ids.length)} to ${place}`)
      stopSelecting()
    },
    onError: (error) => toast.error(error.message),
  })

  const { mutate: removeItems, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.boxItems.removeMany),
    onSuccess: () => {
      setIsDeleteOpen(false)
      stopSelecting()
    },
    onError: (error) => toast.error(error.message),
  })

  function startAdding() {
    if (!canAdd) return
    /* A search can hide the new item, so it clears. The tag filter stays, because the new item gets its tags. */
    setSearch("")
    setIsSelecting(false)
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

  function startSelecting() {
    setIsAdding(false)
    setIsSelecting(true)
  }

  function stopSelecting() {
    setIsSelecting(false)
    setCheckedIds([])
  }

  function toggleChecked(id: Id<"boxItems">) {
    setCheckedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    )
  }

  function toggleAll() {
    setCheckedIds(isAllChecked ? [] : items.map((item) => item._id))
  }

  /* Ctrl or Cmd with a click selects, the same as in a file manager */
  function handleCardClick(id: Id<"boxItems">, event: React.MouseEvent) {
    if (isSelecting || event.metaKey || event.ctrlKey) {
      if (!isSelecting) startSelecting()
      toggleChecked(id)
      return
    }
    onSelectItem(id)
  }

  /* Effect Events read the latest state, so the listener subscribes once */
  const onNewKey = React.useEffectEvent(startAdding)
  const onEscapeKey = React.useEffectEvent((event: KeyboardEvent) => {
    if (!isSelecting) return
    /* Escape leaves the select mode first. It must not also close a sheet. */
    event.preventDefault()
    stopSelecting()
  })

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented ||
        ignoresShortcut(event.target)
      ) {
        return
      }
      if (event.key === "Escape") {
        onEscapeKey(event)
        return
      }
      if (event.key.toLowerCase() !== NEW_ITEM_KEY) return
      event.preventDefault()
      onNewKey()
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  const itemCount = allItems.length
  const title = box ? box.name : scope === "all" ? "All items" : "Unboxed"

  /* The menu leaves out the box of this list, because a move there changes nothing */
  const moveTargets = [
    ...(scope === "unboxed" ? [] : [{ id: null, name: "Unboxed" }]),
    ...boxes
      .filter((entry) => entry._id !== scope)
      .map((entry) => ({ id: entry._id, name: entry.name })),
  ]

  return (
    <div className="flex flex-col gap-4 p-4 pt-0 md:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          {box ? (
            <BoxPicture
              file={box.pictureFile}
              icon={PackageIcon}
              sizes="40px"
              iconClassName="size-5"
              className="size-10 shrink-0 rounded-md"
            />
          ) : (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              {scope === "all" ? (
                <LayersIcon className="size-5" />
              ) : (
                <PackageOpenIcon className="size-5" />
              )}
            </span>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold">{title}</h1>
            <p className="text-sm text-muted-foreground tabular-nums">
              {countItems(itemCount)}
            </p>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-1">
          <HeaderButton
            label="All items"
            isActive={scope === "all"}
            isCurrent={scope === "all"}
            onClick={() => onSelectScope("all")}
          >
            <LayersIcon />
          </HeaderButton>
          <HeaderButton
            label="Unboxed"
            isActive={scope === "unboxed"}
            isCurrent={scope === "unboxed"}
            onClick={() => onSelectScope("unboxed")}
          >
            <PackageOpenIcon />
          </HeaderButton>
          <HeaderButton
            label="Tags"
            isActive={openPanel === "tags"}
            onClick={onOpenTags}
          >
            <TagsIcon />
          </HeaderButton>
          <Separator orientation="vertical" className="mx-1 h-5" />
          <HeaderButton
            label={isSelecting ? "Stop selecting" : "Select items"}
            isActive={isSelecting}
            disabled={itemCount === 0}
            onClick={isSelecting ? stopSelecting : startSelecting}
          >
            <ListChecksIcon />
          </HeaderButton>
          {box ? (
            <HeaderButton
              label="Box settings"
              isActive={openPanel === "box"}
              onClick={onOpenBox}
            >
              <Settings2Icon />
            </HeaderButton>
          ) : null}
          <HeaderButton
            ref={newButtonRef}
            label="New item"
            shortcut="N"
            isActive={isAdding}
            disabled={!canAdd}
            onClick={startAdding}
          >
            <PlusIcon />
          </HeaderButton>
        </div>
      </div>

      {itemCount > 0 ? (
        <div className="flex flex-col gap-3">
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
          {filterTags.length > 0 ? (
            <div
              role="group"
              aria-label="Filter by tag"
              className="flex flex-wrap items-center gap-1.5"
            >
              {filterTags.map((tag) => (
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
            createItem({
              boxId: box?._id,
              name,
              tagIds: activeFilterIds,
            })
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
              boxName={
                scope === "all"
                  ? item.boxId
                    ? (boxNames.get(item.boxId) ?? "")
                    : "Unboxed"
                  : null
              }
              isSelected={!isSelecting && item._id === selectedItemId}
              isChecked={isSelecting ? checked.includes(item._id) : null}
              onClick={(event) => handleCardClick(item._id, event)}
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
        <EmptyList scope={scope} canAdd={canAdd} onAdd={startAdding} />
      )}

      {isSelecting ? (
        <div
          role="toolbar"
          aria-label="Selected items"
          className="sticky bottom-4 z-10 mx-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-md bg-popover p-1.5 text-popover-foreground shadow-md ring-1 ring-overlay-ring"
        >
          <span className="px-2 text-sm font-medium tabular-nums">
            {checked.length} selected
          </span>
          <Button variant="ghost" size="sm" onClick={toggleAll}>
            {isAllChecked ? "Select none" : "Select all"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={checked.length === 0 || isMoving}
                />
              }
            >
              <FolderInputIcon data-icon="inline-start" />
              Move to
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="max-h-80 w-56">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Move to</DropdownMenuLabel>
                {moveTargets.map((target, index) => (
                  <React.Fragment key={target.id ?? "unboxed"}>
                    {target.id && index > 0 && !moveTargets[index - 1].id ? (
                      <DropdownMenuSeparator />
                    ) : null}
                    <DropdownMenuItem
                      onClick={() =>
                        moveItems({ ids: checked, boxId: target.id })
                      }
                    >
                      {target.id ? <PackageIcon /> : <PackageOpenIcon />}
                      <span className="truncate">{target.name}</span>
                    </DropdownMenuItem>
                  </React.Fragment>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="ghost"
            size="sm"
            disabled={checked.length === 0}
            onClick={() => setIsDeleteOpen(true)}
          >
            <Trash2Icon data-icon="inline-start" />
            Delete
          </Button>
          <HeaderButton
            label="Stop selecting"
            shortcut="Esc"
            onClick={stopSelecting}
          >
            <XIcon />
          </HeaderButton>
        </div>
      ) : null}

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={`Delete ${countItems(checked.length)}?`}
        description="The selected items and their pictures will be deleted. You cannot undo this."
        isPending={isDeleting}
        onConfirm={() => removeItems({ ids: checked })}
      />
    </div>
  )
}

function HeaderButton({
  ref,
  label,
  shortcut,
  isActive = false,
  isCurrent = false,
  disabled,
  onClick,
  children,
}: {
  ref?: React.Ref<HTMLButtonElement>
  label: string
  shortcut?: string
  isActive?: boolean
  /* The list buttons are navigation, so the current list gets aria-current */
  isCurrent?: boolean
  disabled?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            ref={ref}
            variant={isActive ? "muted" : "ghost"}
            size="icon"
            aria-label={label}
            aria-keyshortcuts={shortcut}
            aria-current={isCurrent ? "page" : undefined}
            disabled={disabled}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut ? <Kbd>{shortcut}</Kbd> : null}
      </TooltipContent>
    </Tooltip>
  )
}

const EMPTY_TEXT = {
  all: {
    icon: LayersIcon,
    title: "No items yet",
    description:
      "List what you own first. Put each item in a box when you pack it.",
  },
  unboxed: {
    icon: PackageOpenIcon,
    title: "Everything is in a box",
    description: "Items that are not in a box yet show here.",
  },
  box: {
    icon: PackageOpenIcon,
    title: "This box is empty",
    description:
      "Add what you put in it, or move items here from All items or Unboxed.",
  },
}

function EmptyList({
  scope,
  canAdd,
  onAdd,
}: {
  scope: ItemScope
  canAdd: boolean
  onAdd: () => void
}) {
  const text =
    EMPTY_TEXT[
      scope === "all" ? "all" : scope === "unboxed" ? "unboxed" : "box"
    ]
  const Icon = text.icon
  return (
    <Empty className="p-6 md:p-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{text.title}</EmptyTitle>
        <EmptyDescription>{text.description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {canAdd ? (
          <Button variant="outline" onClick={onAdd}>
            <PlusIcon data-icon="inline-start" />
            New item
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">
            You can have up to {MAX_ITEMS} items.
          </p>
        )}
      </EmptyContent>
    </Empty>
  )
}

function ItemCard({
  item,
  tagsById,
  boxName,
  isSelected,
  isChecked,
  onClick,
}: {
  item: Item
  tagsById: Map<Id<"boxTags">, Tag>
  /* Null hides the box line, because every item of the list is in the same place */
  boxName: string | null
  isSelected: boolean
  /* Null outside the select mode */
  isChecked: boolean | null
  onClick: (event: React.MouseEvent) => void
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
        aria-pressed={isChecked ?? undefined}
        onClick={onClick}
        className={cn(
          "relative flex w-full pressable flex-col gap-2 rounded-md p-1.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
          isSelected || isChecked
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
        {isChecked !== null ? (
          <span
            aria-hidden
            className={cn(
              "absolute top-3 left-3 flex size-5 items-center justify-center rounded-xs border shadow-sm",
              isChecked
                ? "border-brand bg-brand text-brand-foreground"
                : "border-input bg-control"
            )}
          >
            {isChecked ? <CheckIcon className="size-3.5" /> : null}
          </span>
        ) : null}
        <span className="flex min-w-0 flex-col gap-1.5 px-0.5 pb-0.5">
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium">{item.name}</span>
            {boxName !== null ? (
              <span className="truncate text-xs text-muted-foreground">
                {boxName}
              </span>
            ) : null}
          </span>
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
