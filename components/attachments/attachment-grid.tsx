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
import {
  Attachment as AttachmentTile,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@/components/ui/attachment"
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
  /* Only a draft has a name. Convex storage does not keep the file name. */
  name?: string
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
  const mediaClass = isLarge ? "aspect-4/3" : undefined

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
            : "grid-cols-[repeat(auto-fill,7rem)]",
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
          const { title, description } = tileText(item)
          const icon = item.isLink ? <LinkIcon /> : <FileTextIcon />
          const isImage = Boolean(
            item.contentType?.startsWith("image/") && item.url
          )

          return (
            <AttachmentTile
              key={item.id}
              orientation="vertical"
              className={TILE_CLASS}
            >
              <AttachmentMedia
                variant={isImage ? "image" : "icon"}
                className={mediaClass}
              >
                {isImage && item.url ? (
                  <FileImage
                    src={item.url}
                    isLink={item.isLink ?? false}
                    fallback={icon}
                    alt=""
                    fill
                    sizes={isLarge ? "(min-width: 768px) 14rem, 50vw" : "112px"}
                  />
                ) : (
                  icon
                )}
              </AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>{title}</AttachmentTitle>
                {description ? (
                  <AttachmentDescription>{description}</AttachmentDescription>
                ) : null}
              </AttachmentContent>
              {!item.url ? null : openInNewTab ? (
                <AttachmentTrigger
                  aria-label={`Open ${itemLabel}`}
                  render={
                    <a href={item.url} target="_blank" rel="noreferrer" />
                  }
                />
              ) : (
                <AttachmentTrigger
                  aria-label={`View ${itemLabel}`}
                  onClick={() => {
                    setViewerStartId(item.id)
                    setIsViewerOpen(true)
                  }}
                />
              )}
              {isEditable ? (
                <AttachmentActions>
                  {onReplace && onReplaceLink ? (
                    <AddFilePopover
                      {...popoverLabels}
                      render={
                        <AttachmentAction
                          variant="outline"
                          aria-label={`Change ${itemLabel}`}
                          className={TILE_ACTION_CLASS}
                        />
                      }
                      onUpload={() => openReplaceDialog(item.id)}
                      onAddLink={(url) => onReplaceLink(item.id, url)}
                    >
                      <RefreshCwIcon />
                    </AddFilePopover>
                  ) : onReplace ? (
                    <AttachmentAction
                      variant="outline"
                      aria-label={`Change ${itemLabel}`}
                      onClick={() => openReplaceDialog(item.id)}
                      className={TILE_ACTION_CLASS}
                    >
                      <RefreshCwIcon />
                    </AttachmentAction>
                  ) : null}
                  {onRemove ? (
                    <AttachmentAction
                      variant="outline"
                      aria-label={`Remove ${itemLabel}`}
                      onClick={() => onRemove(item.id)}
                      className={TILE_ACTION_CLASS}
                    >
                      <XIcon />
                    </AttachmentAction>
                  ) : null}
                </AttachmentActions>
              ) : null}
            </AttachmentTile>
          )
        })}

        {Array.from({ length: pendingCount }, (_, index) => (
          <AttachmentTile
            key={`pending-${index}`}
            state="uploading"
            orientation="vertical"
            className={TILE_CLASS}
          >
            <AttachmentMedia className={mediaClass}>
              <Spinner className="size-6" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>Uploading</AttachmentTitle>
            </AttachmentContent>
          </AttachmentTile>
        ))}

        {canAdd ? (
          <AttachmentTile
            state="idle"
            orientation="vertical"
            className={TILE_CLASS}
          >
            <AttachmentMedia
              className={cn("text-muted-foreground", mediaClass)}
            >
              <PlusIcon />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>Add {noun}</AttachmentTitle>
              <AttachmentDescription>Or drop here</AttachmentDescription>
            </AttachmentContent>
            {onAddLink ? (
              <AddFilePopover
                {...popoverLabels}
                render={<AttachmentTrigger aria-label={`Add ${noun}`} />}
                onUpload={openAddDialog}
                onAddLink={addLink}
              >
                {null}
              </AddFilePopover>
            ) : (
              <AttachmentTrigger
                aria-label={`Add ${noun}`}
                onClick={openAddDialog}
              />
            )}
          </AttachmentTile>
        ) : null}
        {/* The hook ignores a drop when the input is disabled. The add tile is the keyboard path, so the input takes no focus. */}
        {readOnly ? null : (
          <input
            {...getInputProps()}
            disabled={disabled}
            tabIndex={-1}
            className="sr-only"
          />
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

/* The grid sets the tile width, so override the fixed widths of the vertical tile */
const TILE_CLASS = "w-full has-data-[slot=attachment-content]:w-full"

/* An open popover takes the focus out of the tile, so the popup state keeps its trigger on screen */
const TILE_ACTION_CLASS =
  "rounded-full shadow-sm opacity-0 transition-opacity group-focus-within/attachment:opacity-100 group-hover/attachment:opacity-100 group-active/attachment:opacity-100 data-popup-open:opacity-100"

/* Short names for common types. A long MIME subtype does not fit in a tile. */
const TYPE_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "text/plain": "TXT",
  "application/zip": "ZIP",
}

const MEDIA_LABELS: Record<string, string> = {
  image: "Image",
  video: "Video",
  audio: "Audio",
}

function typeLabel(contentType: string | undefined) {
  if (!contentType) return null
  const known = TYPE_LABELS[contentType]
  if (known) return known
  const [type = "", subtype = ""] = contentType.split("/")
  if (/^[a-z0-9]{2,4}$/i.test(subtype)) return subtype.toUpperCase()
  return MEDIA_LABELS[type] ?? null
}

function tileText(item: Attachment) {
  const type = typeLabel(item.contentType)
  if (item.isLink && item.url) {
    return {
      title: item.name ?? hostOf(item.url),
      description: type ? `${type} link` : "Link",
    }
  }
  return {
    title: item.name ?? type ?? "File",
    description:
      item.size !== undefined ? formatBytes(item.size, 1) : undefined,
  }
}
