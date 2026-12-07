"use client"

/* Left panel of the grocery app with every item, the items without a group, and the groups */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import {
  CircleDashedIcon,
  EllipsisIcon,
  LayersIcon,
  PlusIcon,
  ShoppingBasketIcon,
} from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { toast } from "@/lib/toast"
import { cn } from "@/lib/utils"
import { MAX_GROUP_NAME_LENGTH } from "@/types/grocery"
import DeleteDialog from "../../components/delete-dialog"
import NameInput from "../../components/name-input"
import {
  countItems,
  DEFAULT_VIEW,
  Group,
  hasDuplicateName,
  isInView,
  Item,
  View,
} from "../lib"

type Props = {
  items: Item[]
  groups: Group[]
  view: View
  onSelectView: (view: View) => void
}

const NAV_ITEM_CLASS =
  "w-full min-w-0 justify-start font-normal aria-[current=page]:font-medium [&_svg]:text-muted-foreground"

const VIEWS = [
  { id: "all", label: "All items", icon: ShoppingBasketIcon },
  { id: "none", label: "No group", icon: CircleDashedIcon },
] as const

/* A row that unmounts loses focus, so the next frame moves it to the row that replaces it */
function focusLater(selector: string) {
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(selector)?.focus()
  )
}

export default function GroceryNav({
  items,
  groups,
  view,
  onSelectView,
}: Props) {
  const id = React.useId()
  const [isCreating, setIsCreating] = React.useState(false)

  const { mutate: addGroup } = useMutation({
    mutationFn: useConvexMutation(api.groceryGroups.add),
    onSuccess: (groupId: Id<"groceryGroups">) => {
      onSelectView(groupId)
      focusLater(`[data-group-id="${groupId}"]`)
    },
    onError: (error) => toast.error(error.message),
  })

  const toBuy = items.filter((item) => !item.checked)
  const countOf = (target: View) =>
    toBuy.filter((item) => isInView(item, target)).length

  function submitNewGroup(name: string) {
    if (hasDuplicateName(groups, name)) {
      toast.error(`"${name}" is already a group`)
      return
    }
    addGroup({ name })
  }

  return (
    <nav aria-label="Grocery views" className="flex flex-col gap-5 p-3">
      <ul className="flex flex-col gap-0.5">
        {VIEWS.map(({ id: viewId, label, icon: Icon }) => (
          <li key={viewId}>
            <Button
              variant={view === viewId ? "muted" : "ghost"}
              aria-current={view === viewId ? "page" : undefined}
              onClick={() => onSelectView(viewId)}
              className={NAV_ITEM_CLASS}
            >
              <Icon />
              {label}
              <Count value={countOf(viewId)} />
            </Button>
          </li>
        ))}
      </ul>

      <section aria-labelledby={`${id}-groups`} className="flex flex-col gap-1">
        <div className="group/groups-header flex items-center justify-between pr-1 pl-2">
          <h2
            id={`${id}-groups`}
            className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            Groups
          </h2>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  id={`${id}-new-group`}
                  variant="ghost"
                  size="icon-xs"
                  aria-label="New group"
                  onClick={() => setIsCreating(true)}
                  className="text-muted-foreground"
                />
              }
            >
              <PlusIcon />
            </TooltipTrigger>
            <TooltipContent>New group</TooltipContent>
          </Tooltip>
        </div>

        {groups.length > 0 ? (
          <ul className="flex flex-col gap-0.5">
            {groups.map((group) => (
              <GroupRow
                key={group._id}
                group={group}
                groups={groups}
                isActive={view === group._id}
                toBuyCount={countOf(group._id)}
                itemCount={
                  items.filter((item) => item.groupIds.includes(group._id))
                    .length
                }
                onSelect={() => onSelectView(group._id)}
                onRemoved={() => {
                  if (view === group._id) onSelectView(DEFAULT_VIEW)
                }}
              />
            ))}
          </ul>
        ) : isCreating ? null : (
          <p className="px-2 text-sm text-muted-foreground">
            Collect the items for one purpose, such as a recipe or a repair job.
          </p>
        )}

        {isCreating ? (
          <NameInput
            label="New group name"
            placeholder="Group name, like Beef pasta"
            maxLength={MAX_GROUP_NAME_LENGTH}
            onSubmit={submitNewGroup}
            onClose={() => {
              setIsCreating(false)
              focusLater(`#${CSS.escape(`${id}-new-group`)}`)
            }}
          />
        ) : null}
      </section>
    </nav>
  )
}

function Count({ value, className }: { value: number; className?: string }) {
  return (
    <span
      className={cn(
        "ml-auto text-xs leading-none font-normal text-muted-foreground tabular-nums",
        className
      )}
    >
      {value > 0 ? value : null}
    </span>
  )
}

function GroupRow({
  group,
  groups,
  isActive,
  toBuyCount,
  itemCount,
  onSelect,
  onRemoved,
}: {
  group: Group
  groups: Group[]
  isActive: boolean
  toBuyCount: number
  itemCount: number
  onSelect: () => void
  onRemoved: () => void
}) {
  const [isRenaming, setIsRenaming] = React.useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)

  const { mutate: renameGroup } = useMutation({
    mutationFn: useConvexMutation(api.groceryGroups.rename),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: removeGroup, isPending: isRemoving } = useMutation({
    mutationFn: useConvexMutation(api.groceryGroups.remove),
    onSuccess: () => {
      setIsDeleteOpen(false)
      onRemoved()
    },
    onError: (error) => toast.error(error.message),
  })

  function submitRename(name: string) {
    if (name === group.name) return
    if (hasDuplicateName(groups, name, group._id)) {
      toast.error(`"${name}" is already a group`)
      return
    }
    renameGroup({ id: group._id, name })
  }

  if (isRenaming) {
    return (
      <li>
        <NameInput
          label="Group name"
          placeholder="Group name"
          maxLength={MAX_GROUP_NAME_LENGTH}
          defaultValue={group.name}
          onSubmit={submitRename}
          onClose={() => {
            setIsRenaming(false)
            focusLater(`[data-group-id="${group._id}"]`)
          }}
        />
      </li>
    )
  }

  return (
    <li className="group/group relative">
      <Button
        variant={isActive ? "muted" : "ghost"}
        data-group-id={group._id}
        aria-current={isActive ? "page" : undefined}
        onClick={onSelect}
        className={cn(
          NAV_ITEM_CLASS,
          "pr-9",
          isActive
            ? "group-hover/group:bg-button-muted-hover group-active/group:bg-button-muted-hover group-has-data-popup-open/group:bg-button-muted-hover"
            : "group-hover/group:bg-button-ghost-hover group-active/group:bg-button-ghost-hover group-has-data-popup-open/group:bg-button-ghost-hover"
        )}
      >
        <LayersIcon />
        <span className="truncate">{group.name}</span>
        {/* The actions button covers the count when it shows */}
        <Count
          value={toBuyCount}
          className="transition-opacity group-focus-within/group:opacity-0 group-hover/group:opacity-0 group-has-data-popup-open/group:opacity-0"
        />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant={isActive ? "ghost" : "muted"}
              size="icon-xs"
              aria-label={`${group.name} actions`}
              className="absolute top-1 right-1 bg-transparent opacity-0 transition-opacity group-focus-within/group:opacity-100 group-hover/group:opacity-100 data-popup-open:opacity-100"
            >
              <EllipsisIcon />
            </Button>
          }
        />
        <DropdownMenuContent align="start">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setIsRenaming(true)}>
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setIsDeleteOpen(true)}>
              Delete
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title={`Delete ${group.name}?`}
        description={
          itemCount === 0
            ? "This group has no items."
            : `Its ${countItems(itemCount)} ${itemCount === 1 ? "stays" : "stay"} on your list, without this group.`
        }
        isPending={isRemoving}
        onConfirm={() => removeGroup({ id: group._id })}
      />
    </li>
  )
}
