"use client"

/* Grocery app with the groups on the left, the list in the middle, and the selected item on the right. The middle panel is always on screen. */

import { api } from "@/convex/_generated/api"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation, useQuery } from "@tanstack/react-query"
import {
  CheckCheckIcon,
  CircleDashedIcon,
  EllipsisIcon,
  MousePointerClickIcon,
  ShoppingBasketIcon,
} from "lucide-react"
import { useSearchParams } from "next/navigation"
import React from "react"
import SidePanel from "@/components/layout/side-panel"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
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
import { Kbd } from "@/components/ui/kbd"
import Loader from "@/components/ui/loader"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { MIN_WIDTH, useMediaQuery } from "@/hooks/use-media-query"
import { groceryQueries } from "@/lib/query-options"
import { toast } from "@/lib/toast"
import { MAX_GROUP_NAME_LENGTH } from "@/types/grocery"
import DeleteDialog from "../../components/delete-dialog"
import NameInput from "../../components/name-input"
import GroceryList from "./grocery-list"
import GroceryMenu from "./grocery-menu"
import GroceryNav from "./grocery-nav"
import ItemDetail from "./item-detail"
import QuickAdd from "./quick-add"
import {
  countItems,
  DEFAULT_VIEW,
  formatPrice,
  Group,
  hasDuplicateName,
  isInView,
  Item,
  parseView,
  sumPrices,
  View,
} from "../lib"

/* The selected item and the view are in the URL, so a refresh opens the same place */
const SELECTED_PARAM = "item"
const VIEW_PARAM = "group"

const ADD_ITEM_KEY = "n"

/* A letter key must still type text and must not act behind an open dialog */
function ignoresShortcut(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
      target.closest('[role="dialog"], [role="alertdialog"]') !== null)
  )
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

export default function GroceryApp() {
  const { data: items, isPending } = useQuery(groceryQueries.items())
  const { data: groups = [], isPending: isGroupsPending } = useQuery(
    groceryQueries.groups()
  )
  const searchParams = useSearchParams()
  const selectedId = searchParams.get(SELECTED_PARAM)
  const view = parseView(searchParams.get(VIEW_PARAM), groups)
  const activeGroup = groups.find((g) => g._id === view) ?? null
  const isNavInline = useMediaQuery(MIN_WIDTH.md)
  const isDetailInline = useMediaQuery(MIN_WIDTH.xl)
  const quickAddRef = React.useRef<HTMLInputElement>(null)

  const [isNavOpen, setIsNavOpen] = React.useState(false)
  const [isClearOpen, setIsClearOpen] = React.useState(false)

  /* A sheet must not open again when the window becomes narrow */
  if (isNavInline && isNavOpen) setIsNavOpen(false)

  const { mutate: toggleChecked } = useMutation({
    mutationFn: useConvexMutation(api.groceryItems.toggleChecked),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: clearList, isPending: isClearing } = useMutation({
    mutationFn: useConvexMutation(api.groceryItems.removeAll),
    onSuccess: () => {
      setIsClearOpen(false)
      setParams({ [SELECTED_PARAM]: null, [VIEW_PARAM]: null })
    },
    onError: (error) => toast.error(error.message),
  })

  const allItems = items ?? []
  const viewItems = allItems.filter((item) => isInView(item, view))
  const toBuy = viewItems.filter((item) => !item.checked)
  const checked = viewItems.filter((item) => item.checked)

  const selected = allItems.find((item) => item._id === selectedId) ?? null

  /* A closing sheet stays on screen after the URL clears, so it keeps the last content */
  const [lastSelected, setLastSelected] = React.useState(selected)
  if (selected && selected !== lastSelected) setLastSelected(selected)
  const shownItem = isDetailInline ? selected : (selected ?? lastSelected)

  function selectView(next: View) {
    setIsNavOpen(false)
    setParams({
      [VIEW_PARAM]: next === DEFAULT_VIEW ? null : next,
      [SELECTED_PARAM]: null,
    })
  }

  function openItem(item: Item) {
    setParams({ [SELECTED_PARAM]: item._id })
  }

  function closeDetail() {
    setParams({ [SELECTED_PARAM]: null })
  }

  function focusQuickAdd() {
    quickAddRef.current?.focus()
  }

  /* An Effect Event reads the latest ref, so the listener subscribes once */
  const onAddKey = React.useEffectEvent(focusQuickAdd)

  React.useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== ADD_ITEM_KEY ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented ||
        ignoresShortcut(event.target)
      ) {
        return
      }
      event.preventDefault()
      onAddKey()
    }

    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [])

  if (isPending || isGroupsPending) {
    return <Loader />
  }

  function renderList() {
    if (viewItems.length === 0) {
      return activeGroup ? (
        <ListEmpty
          icon={ShoppingBasketIcon}
          title={`Nothing in ${activeGroup.name} yet`}
          description="Add items above, and they join this group."
        />
      ) : view === "none" ? (
        <ListEmpty
          icon={CircleDashedIcon}
          title="Every item has a group"
          description="Items without a group show here."
        />
      ) : (
        <ListEmpty
          icon={ShoppingBasketIcon}
          title="Your list is empty"
          description="Type an item above and press Enter. Add the quantity and price if you know them."
        />
      )
    }

    return (
      <>
        {toBuy.length === 0 ? (
          <ListEmpty
            icon={CheckCheckIcon}
            title="All checked"
            description="You have everything here."
          />
        ) : null}
        <GroceryList
          toBuy={toBuy}
          checked={checked}
          groups={groups}
          currentGroupId={activeGroup?._id ?? null}
          selectOnArrow={isDetailInline}
          selectedId={selectedId}
          onSelect={openItem}
          onToggle={(item) => toggleChecked({ id: item._id })}
        />
      </>
    )
  }

  const toBuyTotal = sumPrices(toBuy)
  const summary = [
    countItems(viewItems.length),
    checked.length > 0 ? `${checked.length} checked` : null,
    toBuyTotal > 0 ? `${formatPrice(toBuyTotal)} to buy` : null,
  ].filter((part) => part !== null)

  return (
    <div className="grid flex-1 grid-cols-1 md:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(20rem,1fr)_minmax(22.5rem,28.75rem)]">
      <SidePanel
        side="left"
        label="Grocery groups"
        inline={isNavInline}
        open={isNavOpen}
        onOpenChange={setIsNavOpen}
      >
        <GroceryNav
          items={allItems}
          groups={groups}
          view={view}
          onSelectView={selectView}
        />
      </SidePanel>

      <section aria-label="Grocery list" className="min-w-0">
        <GroceryMenu onOpen={() => setIsNavOpen(true)} />
        <div className="flex flex-col gap-4 p-4 pt-0 md:p-6">
          <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              {activeGroup ? (
                <GroupTitle
                  key={activeGroup._id}
                  group={activeGroup}
                  groups={groups}
                />
              ) : (
                <h1 className="truncate text-xl font-semibold">
                  {view === "none" ? "No group" : "All items"}
                </h1>
              )}
              <p className="text-sm text-muted-foreground tabular-nums">
                {summary.join(" · ")}
              </p>
            </div>

            {allItems.length > 0 ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="List actions"
                      className="ml-auto"
                    >
                      <EllipsisIcon />
                    </Button>
                  }
                />
                <DropdownMenuContent align="end">
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={() => setIsClearOpen(true)}>
                      Clear the whole list
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>

          <QuickAdd
            items={allItems}
            groupId={activeGroup?._id ?? null}
            groupName={activeGroup?.name ?? null}
            inputRef={quickAddRef}
          />

          {renderList()}
        </div>
      </section>

      <SidePanel
        side="right"
        label="Item details"
        inline={isDetailInline}
        open={selected !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) closeDetail()
        }}
      >
        {shownItem ? (
          <ItemDetail
            key={shownItem._id}
            item={shownItem}
            items={allItems}
            groups={groups}
            onClose={closeDetail}
            onToggle={(item) => toggleChecked({ id: item._id })}
          />
        ) : (
          <Empty className="h-full">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MousePointerClickIcon />
              </EmptyMedia>
              <EmptyTitle>No item selected</EmptyTitle>
              <EmptyDescription>
                Select an item to change its quantity, price, and groups.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                Press <Kbd>N</Kbd> to add an item
              </p>
            </EmptyContent>
          </Empty>
        )}
      </SidePanel>

      <DeleteDialog
        open={isClearOpen}
        onOpenChange={setIsClearOpen}
        title="Clear the whole list?"
        description={`All ${countItems(allItems.length)} and every group will be deleted. You cannot undo this.`}
        isPending={isClearing}
        onConfirm={() => clearList({})}
      />
    </div>
  )
}

/* Page title of a group that turns into a name field on click */
function GroupTitle({ group, groups }: { group: Group; groups: Group[] }) {
  const id = React.useId()
  const [isRenaming, setIsRenaming] = React.useState(false)

  const { mutate: renameGroup } = useMutation({
    mutationFn: useConvexMutation(api.groceryGroups.rename),
    onError: (error) => toast.error(error.message),
  })

  function submit(name: string) {
    if (name === group.name) return
    if (hasDuplicateName(groups, name, group._id)) {
      toast.error(`"${name}" is already a group`)
      return
    }
    renameGroup({ id: group._id, name })
  }

  if (isRenaming) {
    return (
      <NameInput
        label="Group name"
        placeholder="Group name"
        maxLength={MAX_GROUP_NAME_LENGTH}
        defaultValue={group.name}
        onSubmit={submit}
        onClose={() => {
          setIsRenaming(false)
          requestAnimationFrame(() => document.getElementById(id)?.focus())
        }}
        className="-ml-2 w-72 max-w-full px-2 text-xl font-semibold"
      />
    )
  }

  return (
    <h1 className="-ml-2 min-w-0 text-xl font-semibold">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              id={id}
              variant="ghost"
              onClick={() => setIsRenaming(true)}
              className="h-8 max-w-full px-2 text-xl font-semibold"
            />
          }
        >
          <span className="truncate">{group.name}</span>
        </TooltipTrigger>
        <TooltipContent>Rename group</TooltipContent>
      </Tooltip>
    </h1>
  )
}

function ListEmpty({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType
  title: string
  description: string
}) {
  return (
    <Empty className="p-6 md:p-8">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}
