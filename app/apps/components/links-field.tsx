"use client"

/* Editable list of links, such as a booking, a website, or a video. Each change saves the whole list. */

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  restrictToParentElement,
  restrictToVerticalAxis,
} from "@dnd-kit/modifiers"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  GripVerticalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  XIcon,
} from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import {
  EmojiPicker,
  EmojiPickerContent,
  EmojiPickerFooter,
  EmojiPickerSearch,
} from "@/components/ui/emoji-picker"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { MAX_LINK_LABEL_LENGTH, MAX_LINKS } from "@/types/links"
import { hostOf, normalizeUrl } from "@/lib/url"
import { LINK_ICONS, linkKind, linkLabel, type Link } from "../lib/links"

type Props = {
  id: string
  links: Link[]
  max?: number
  /* False hides the label input, and each row shows the host name */
  showLabel?: boolean
  /* False hides the emoji picker and the site icon of each row */
  showEmoji?: boolean
  /* Return the save promise, so a failed save can undo the optimistic change */
  onChange: (links: Link[]) => Promise<unknown>
}

/* The links have no ID. The URL and its count among duplicates make one that stays the same when a link moves, so the row keeps its DOM node and its focus. */
function linkIds(links: Link[]) {
  const seen = new Map<string, number>()
  return links.map((link) => {
    const count = seen.get(link.url) ?? 0
    seen.set(link.url, count + 1)
    return `${link.url}#${count}`
  })
}

/* Focus falls to the body when the edit form unmounts, so move it back to the row */
function focusRow(rowId: string) {
  requestAnimationFrame(() => {
    if (document.activeElement === document.body) {
      document
        .querySelector<HTMLElement>(
          `[data-link-row="${window.CSS.escape(rowId)}"]`
        )
        ?.focus()
    }
  })
}

export default function LinksField({
  id,
  links: savedLinks,
  max = MAX_LINKS,
  showLabel = true,
  showEmoji = true,
  onChange,
}: Props) {
  const [editingIndex, setEditingIndex] = React.useState<number | null>(null)
  /* The pending list shows at once. New saved links from the server replace it. */
  const [pending, setPending] = React.useState<{
    base: Link[]
    links: Link[]
  } | null>(null)
  const links =
    pending && pending.base === savedLinks ? pending.links : savedLinks

  function save(next: Link[]) {
    setPending({ base: savedLinks, links: next })
    onChange(next).catch(() => setPending(null))
  }
  const sensors = useSensors(
    /* A short move starts the drag, so a click on the handle stays a click */
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )
  const ids = linkIds(links)

  function update(index: number, patch: Partial<Link>) {
    save(links.map((link, i) => (i === index ? { ...link, ...patch } : link)))
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= links.length || from === to) return
    save(arrayMove(links, from, to))
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)))
  }

  function stopEditing(rowId: string) {
    setEditingIndex(null)
    focusRow(rowId)
  }

  return (
    <div className="flex flex-col gap-2">
      {links.length > 0 ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ul className="flex flex-col gap-0.5">
              {links.map((link, index) =>
                index === editingIndex ? (
                  <li key={ids[index]} className="py-1">
                    <LinkForm
                      id={`${id}-edit-${index}`}
                      initial={link}
                      submitLabel="Save link"
                      showLabel={showLabel}
                      onSubmit={(next) => {
                        update(index, next)
                        /* An edit can change the URL, and so the ID of the row */
                        stopEditing(
                          `${id}-${linkIds(links.map((item, i) => (i === index ? next : item)))[index]}`
                        )
                      }}
                      onCancel={() => stopEditing(`${id}-${ids[index]}`)}
                    />
                  </li>
                ) : (
                  <LinkRow
                    key={ids[index]}
                    sortableId={ids[index]}
                    rowId={`${id}-${ids[index]}`}
                    link={link}
                    showLabel={showLabel}
                    showEmoji={showEmoji}
                    canSort={links.length > 1 && editingIndex === null}
                    onEmojiChange={(emoji) => update(index, { emoji })}
                    onEdit={() => setEditingIndex(index)}
                    onRemove={() => save(links.filter((_, i) => i !== index))}
                    onMove={(direction) =>
                      move(index, index + (direction === "up" ? -1 : 1))
                    }
                  />
                )
              )}
            </ul>
          </SortableContext>
        </DndContext>
      ) : null}

      {links.length < max && editingIndex === null ? (
        <LinkForm
          id={id}
          submitLabel="Add link"
          showLabel={showLabel}
          onSubmit={(link) => save([...links, link])}
        />
      ) : null}
    </div>
  )
}

/* One form for a new link and for an edit. A new link clears the form after submit, so the user can add the next one. */
function LinkForm({
  id,
  initial,
  submitLabel,
  showLabel,
  onSubmit,
  onCancel,
}: {
  id: string
  initial?: Link
  submitLabel: string
  showLabel: boolean
  onSubmit: (link: Link) => void
  /* Only the edit form has Cancel */
  onCancel?: () => void
}) {
  const [url, setUrl] = React.useState(initial?.url ?? "")
  const [label, setLabel] = React.useState(initial?.label ?? "")
  const [error, setError] = React.useState<string | null>(null)
  const urlRef = React.useRef<HTMLInputElement>(null)
  const isEdit = initial !== undefined

  function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    const href = normalizeUrl(url)
    if (!href) {
      setError("Enter a web link, such as booking.com/hotel")
      return
    }
    /* Keep the fields that this form does not edit */
    onSubmit({
      url: href,
      label: showLabel ? label.trim() || undefined : initial?.label,
      emoji: initial?.emoji,
    })
    if (!isEdit) {
      setUrl("")
      setLabel("")
      setError(null)
      urlRef.current?.focus()
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLFormElement>) {
    if (e.key === "Escape" && onCancel) {
      /* Escape must close the edit, not the sheet around it */
      e.stopPropagation()
      onCancel()
    }
  }

  return (
    /* A nested form is not valid HTML, so this form must not sit inside another form */
    <form
      onSubmit={submit}
      onKeyDown={handleKeyDown}
      className="flex flex-col gap-2"
    >
      <div className="flex gap-2">
        <Input
          ref={urlRef}
          id={id}
          autoFocus={isEdit}
          inputMode="url"
          aria-label={isEdit ? "Link" : undefined}
          placeholder="Paste a link"
          value={url}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => {
            setUrl(e.target.value)
            setError(null)
          }}
          className="h-8 min-w-0 flex-1"
        />
        {isEdit ? null : (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="submit"
                  variant="muted"
                  size="icon"
                  aria-label={submitLabel}
                  disabled={!url.trim()}
                />
              }
            >
              <PlusIcon />
            </TooltipTrigger>
            <TooltipContent>{submitLabel}</TooltipContent>
          </Tooltip>
        )}
      </div>
      {showLabel && (isEdit || url.trim()) ? (
        <Input
          aria-label="Link label"
          placeholder="Label (optional)"
          value={label}
          maxLength={MAX_LINK_LABEL_LENGTH}
          onChange={(e) => setLabel(e.target.value)}
          className="h-8"
        />
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      {isEdit ? (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={!url.trim()}>
            Save
          </Button>
        </div>
      ) : null}
    </form>
  )
}

function LinkRow({
  sortableId,
  rowId,
  link,
  showLabel,
  showEmoji,
  canSort,
  onEmojiChange,
  onEdit,
  onRemove,
  onMove,
}: {
  sortableId: string
  rowId: string
  link: Link
  showLabel: boolean
  showEmoji: boolean
  canSort: boolean
  onEmojiChange: (emoji: string | undefined) => void
  onEdit: () => void
  onRemove: () => void
  onMove: (direction: "up" | "down") => void
}) {
  const label = showLabel ? linkLabel(link) : hostOf(link.url)
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: sortableId, disabled: !canSort })

  /* Alt with an arrow moves the link, the same as a stop in the itinerary */
  function handleKeyDown(e: React.KeyboardEvent<HTMLLIElement>) {
    if (!canSort || !e.altKey) return
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
    e.preventDefault()
    onMove(e.key === "ArrowUp" ? "up" : "down")
  }

  return (
    <li
      ref={setNodeRef}
      onKeyDown={handleKeyDown}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={cn(
        "group/link relative flex items-center gap-0.5 rounded-md",
        isDragging
          ? "z-10 bg-muted shadow-md"
          : "hover:bg-button-ghost-hover active:bg-button-ghost-hover"
      )}
    >
      {canSort ? (
        <button
          ref={setActivatorNodeRef}
          type="button"
          aria-label={`Reorder ${label}`}
          aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
          {...attributes}
          {...listeners}
          className="flex h-7 w-4 shrink-0 cursor-grab touch-none items-center justify-center rounded-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        >
          <GripVerticalIcon className="size-3.5" aria-hidden />
        </button>
      ) : null}

      {showEmoji ? (
        <LinkEmojiPicker link={link} onChange={onEmojiChange} />
      ) : null}

      <a
        href={link.url}
        target="_blank"
        rel="noreferrer"
        data-link-row={rowId}
        className="flex min-w-0 flex-1 items-center rounded-md px-1.5 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="truncate">{label}</span>
      </a>

      {/* Hover shows the actions, and keyboard focus shows them too */}
      <div
        className={cn(
          "mr-1 flex shrink-0 opacity-0 transition-opacity group-focus-within/link:opacity-100 group-hover/link:opacity-100",
          isDragging && "opacity-0!"
        )}
      >
        <RowButton label={`Edit ${label}`} tooltip="Edit" onClick={onEdit}>
          <PencilIcon />
        </RowButton>
        <RowButton
          label={`Remove ${label}`}
          tooltip="Remove"
          onClick={onRemove}
        >
          <XIcon />
        </RowButton>
      </div>
    </li>
  )
}

function LinkEmojiPicker({
  link,
  onChange,
}: {
  link: Link
  onChange: (emoji: string | undefined) => void
}) {
  const [open, setOpen] = React.useState(false)
  const label = linkLabel(link)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Choose an emoji for ${label}`}
                  className="shrink-0"
                />
              }
            />
          }
        >
          <LinkMark link={link} className="text-base" />
        </TooltipTrigger>
        <TooltipContent>Choose an emoji</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className="flex h-96 flex-col gap-2 p-2">
        <EmojiPicker
          className="min-h-0 flex-1"
          onEmojiSelect={({ emoji }) => {
            setOpen(false)
            if (emoji !== link.emoji) onChange(emoji)
          }}
        >
          <EmojiPickerSearch />
          <EmojiPickerContent />
          <EmojiPickerFooter />
        </EmojiPicker>
        {link.emoji ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setOpen(false)
              onChange(undefined)
            }}
          >
            <RotateCcwIcon data-icon="inline-start" />
            Use the site icon
          </Button>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}

/* The chosen emoji, or the icon for the kind of site */
function LinkMark({ link, className }: { link: Link; className?: string }) {
  if (link.emoji) {
    return (
      <span
        aria-hidden
        className={cn("shrink-0 font-emoji leading-none", className)}
      >
        {link.emoji}
      </span>
    )
  }
  const Icon = LINK_ICONS[linkKind(link.url)]
  return <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
}

function RowButton({
  label,
  tooltip,
  onClick,
  children,
}: {
  label: string
  tooltip: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

export function LinkList({ links }: { links: Link[] }) {
  if (links.length === 0) return null
  const ids = linkIds(links)
  return (
    <ul className="flex flex-wrap gap-2">
      {links.map((link, index) => (
        <li key={ids[index]}>
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex max-w-64 pressable items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs outline-none hover:bg-button-outline-hover focus-visible:ring-2 focus-visible:ring-ring active:bg-button-outline-hover"
          >
            <LinkMark link={link} className="text-sm" />
            <span className="truncate">{linkLabel(link)}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
