"use client"

/* Attachment tiles with an add tile and a drop target. Use AttachmentField. This grid is internal. */

import {
  FileTextIcon,
  LinkIcon,
  PlusIcon,
  RefreshCwIcon,
  XIcon,
} from "lucide-react"
import React from "react"
import { formatBytes, useFileUpload } from "@/app/hooks/use-file-upload"
import { Spinner } from "@/components/ui/spinner"
import { toast } from "@/lib/toast"
import { hostOf } from "@/lib/url"
import { cn } from "@/lib/utils"
import { MAX_FILE_SIZE } from "@/types/files"
import AddFilePopover from "./add-file-popover"
import AttachmentViewer from "./attachment-viewer"
import FileImage from "./file-image"
import { isImageOnly } from "./file-source"

export type Attachment = {
  id: string
  url: string | null
  contentType?: string
  /* A link has no size, because nothing downloads it */
  size?: number
  isLink?: boolean
}

type Props = {
  attachments: Attachment[]
  max: number
  /* File types for the file dialog and the drop, such as image/* */
  accept?: string
  /* Name of one file in the button labels and the viewer title */
  label: string
  size?: "default" | "large"
  readOnly?: boolean
  /* A viewer dialog cannot open on top of another dialog */
  openInNewTab?: boolean
  /* Files that upload now. Each one shows a spinner tile. */
  pendingCount?: number
  disabled?: boolean
  onAdd?: (files: File[]) => void
  /* Without this prop, the add tile opens the file dialog and does not offer a link */
  onAddLink?: (url: string) => Promise<void> | void
  /* With this prop, each tile has a change button */
  onReplace?: (id: string, file: File) => void
  onReplaceLink?: (id: string, url: string) => Promise<void> | void
  onRemove?: (id: string) => void
}

export default function AttachmentGrid({
  attachments,
  max,
  accept,
  label,
  size = "default",
  readOnly = false,
  openInNewTab = false,
  pendingCount = 0,
  disabled = false,
  onAdd,
  onAddLink,
  onReplace,
  onReplaceLink,
  onRemove,
}: Props) {
  const total = attachments.length + pendingCount
  const isMultiple = max > 1
  const imageOnly = isImageOnly(accept)
  const isEditable = !readOnly && !disabled
  const isLarge = size === "large"
  const [isViewerOpen, setIsViewerOpen] = React.useState(false)
  /* Keep the ID after the dialog closes, so the content stays during the close animation */
  const [viewerStartId, setViewerStartId] = React.useState<string | null>(null)
  /* The file dialog is shared, so remember which tile asked for a new file */
  const replaceIdRef = React.useRef<string | null>(null)

  const [
    { isDragging },
    {
      clearFiles,
      openFileDialog,
      getInputProps,
      handleDragEnter,
      handleDragLeave,
      handleDragOver,
      handleDrop,
    },
  ] = useFileUpload({
    multiple: isMultiple,
    accept,
    maxSize: MAX_FILE_SIZE,
    /* The hook keeps its own file list. Take the files and clear the list, or the hook rejects the same file again as a duplicate. */
    onFilesChange: (added) => {
      if (added.length === 0) return
      clearFiles()
      const files = added.flatMap(({ file }) =>
        file instanceof File ? [file] : []
      )
      /* A drop on a full single file grid replaces the file */
      const replaceId =
        replaceIdRef.current ??
        (!isMultiple && attachments.length === 1 ? attachments[0].id : null)
      replaceIdRef.current = null
      if (replaceId && onReplace && files[0]) {
        onReplace(replaceId, files[0])
        return
      }
      if (total + files.length > max) {
        toast.error(`You can add up to ${max} files.`)
        return
      }
      onAdd?.(files)
    },
    onError: (errors) => {
      for (const error of errors) toast.error(error)
    },
  })

  function openAddDialog() {
    replaceIdRef.current = null
    openFileDialog()
  }

  function openReplaceDialog(id: string) {
    replaceIdRef.current = id
    openFileDialog()
  }

  async function addLink(url: string) {
    if (attachments.some((item) => item.isLink && item.url === url)) {
      throw new Error("This link is already attached")
    }
    if (total + 1 > max) {
      throw new Error(`You can add up to ${max} files.`)
    }
    await onAddLink?.(url)
  }

  const canAdd = isEditable && onAdd !== undefined && total < max
  const noun = imageOnly ? "image" : "file"
  const one = imageOnly ? "an image" : "a file"
  const popoverLabels = {
    uploadLabel: isMultiple ? `Upload ${noun}s` : `Upload ${one}`,
    linkLabel: imageOnly
      ? "Or add a link to an image"
      : "Or add a link to a file or an image",
    linkPlaceholder: imageOnly ? "Paste an image link" : "Paste a link",
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        onDragEnter={isEditable ? handleDragEnter : undefined}
        onDragLeave={isEditable ? handleDragLeave : undefined}
        onDragOver={isEditable ? handleDragOver : undefined}
        onDrop={
          isEditable
            ? (e) => {
                replaceIdRef.current = null
                handleDrop(e)
              }
            : undefined
        }
        className={cn(
          "grid gap-2 rounded-md transition-shadow",
          isLarge
            ? "grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]"
            : "grid-cols-[repeat(auto-fill,5rem)]",
          isDragging &&
            isEditable &&
            "ring-2 ring-ring ring-offset-4 ring-offset-background"
        )}
      >
        {attachments.map((item, index) => {
          const itemLabel = (
            attachments.length > 1
              ? `${label} ${index + 1} of ${attachments.length}`
              : label
          ).toLowerCase()
          const icon = <TileIcon item={item} />
          const preview =
            item.contentType?.startsWith("image/") && item.url ? (
              <FileImage
                src={item.url}
                isLink={item.isLink ?? false}
                fallback={icon}
                alt=""
                fill
                sizes={isLarge ? "(min-width: 768px) 14rem, 50vw" : "80px"}
                className="object-cover"
              />
            ) : (
              icon
            )
          const tileClass = cn(
            "relative flex items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground",
            isLarge ? "aspect-4/3" : "aspect-square"
          )
          const openClass = cn(
            tileClass,
            "w-full pressable outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )

          return (
            <div key={item.id} className="group/tile relative">
              {!item.url ? (
                <div className={tileClass}>{preview}</div>
              ) : openInNewTab ? (
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Open ${itemLabel}`}
                  className={openClass}
                >
                  {preview}
                </a>
              ) : (
                <button
                  type="button"
                  aria-label={`View ${itemLabel}`}
                  onClick={() => {
                    setViewerStartId(item.id)
                    setIsViewerOpen(true)
                  }}
                  className={openClass}
                >
                  {preview}
                </button>
              )}
              {isEditable ? (
                <div className="absolute top-1 right-1 flex gap-1">
                  {onReplace && onReplaceLink ? (
                    <AddFilePopover
                      {...popoverLabels}
                      render={
                        <button
                          type="button"
                          aria-label={`Change ${itemLabel}`}
                          className={TILE_ACTION_CLASS}
                        />
                      }
                      onUpload={() => openReplaceDialog(item.id)}
                      onAddLink={(url) => onReplaceLink(item.id, url)}
                    >
                      <RefreshCwIcon className="size-3.5" />
                    </AddFilePopover>
                  ) : onReplace ? (
                    <button
                      type="button"
                      aria-label={`Change ${itemLabel}`}
                      onClick={() => openReplaceDialog(item.id)}
                      className={TILE_ACTION_CLASS}
                    >
                      <RefreshCwIcon className="size-3.5" />
                    </button>
                  ) : null}
                  {onRemove ? (
                    <button
                      type="button"
                      aria-label={`Remove ${itemLabel}`}
                      onClick={() => onRemove(item.id)}
                      className={TILE_ACTION_CLASS}
                    >
                      <XIcon className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          )
        })}

        {Array.from({ length: pendingCount }, (_, index) => (
          <div
            key={`pending-${index}`}
            className={cn(
              "flex items-center justify-center rounded-md border bg-muted",
              isLarge ? "aspect-4/3" : "aspect-square"
            )}
          >
            <Spinner />
          </div>
        ))}

        {canAdd && onAddLink ? (
          <AddFilePopover
            {...popoverLabels}
            render={<button type="button" className={ADD_TILE_CLASS} />}
            onUpload={openAddDialog}
            onAddLink={addLink}
          >
            <PlusIcon className="size-4" />
            Add
          </AddFilePopover>
        ) : canAdd ? (
          <button
            type="button"
            onClick={openAddDialog}
            className={ADD_TILE_CLASS}
          >
            <PlusIcon className="size-4" />
            Add
          </button>
        ) : null}
        {/* The hook ignores a drop when the input is disabled */}
        {readOnly ? null : (
          <input {...getInputProps()} disabled={disabled} className="sr-only" />
        )}
      </div>
      {/* React events bubble through a portal. Stay outside the drop target, or a drag in the dialog reaches its handlers. */}
      {openInNewTab ? null : (
        <AttachmentViewer
          open={isViewerOpen}
          onOpenChange={setIsViewerOpen}
          attachments={attachments}
          startId={viewerStartId}
          label={label}
        />
      )}
    </div>
  )
}

const ADD_TILE_CLASS =
  "flex aspect-square pressable flex-col items-center justify-center gap-1 rounded-md border border-dashed border-ring text-xs font-medium text-muted-foreground outline-none hover:bg-button-ghost-hover focus-visible:ring-2 focus-visible:ring-ring active:bg-button-ghost-hover"

/* An open popover takes the focus out of the tile, so the popup state keeps its trigger on screen */
const TILE_ACTION_CLASS =
  "flex size-6 pressable items-center justify-center rounded-full bg-background text-foreground opacity-0 shadow-sm transition-opacity outline-none group-focus-within/tile:opacity-100 group-hover/tile:opacity-100 group-active/tile:opacity-100 hover:bg-button-outline-hover focus-visible:ring-2 focus-visible:ring-ring active:bg-button-outline-hover data-popup-open:opacity-100"

/* Short names for common types. A long MIME subtype does not fit in a tile. */
const TYPE_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "text/plain": "TXT",
  "application/zip": "ZIP",
}

function typeLabel(contentType: string | undefined) {
  if (!contentType) return null
  const known = TYPE_LABELS[contentType]
  if (known) return known
  const subtype = contentType.split("/")[1] ?? ""
  return /^[a-z0-9]{2,4}$/i.test(subtype) ? subtype.toUpperCase() : null
}

function TileIcon({ item }: { item: Attachment }) {
  if (item.isLink && item.url) {
    return (
      <span className="flex w-full min-w-0 flex-col items-center gap-1 px-1.5">
        <LinkIcon className="size-5" />
        <span className="w-full truncate text-center text-xs">
          {hostOf(item.url)}
        </span>
      </span>
    )
  }
  const type = typeLabel(item.contentType)
  return (
    <span className="flex flex-col items-center gap-1 text-xs">
      <FileTextIcon className="size-5" />
      {type ? <span className="font-medium">{type}</span> : null}
      {item.size !== undefined ? (
        <span>{formatBytes(item.size, 1)}</span>
      ) : null}
    </span>
  )
}
