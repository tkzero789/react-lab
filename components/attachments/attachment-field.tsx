"use client"

/* The one attachment field of the app. It edits saved files, edits the drafts of a form, or shows files read-only. */

import { useMutation } from "@tanstack/react-query"
import { useUploadFile } from "@/hooks/use-upload-file"
import { toast } from "@/lib/toast"
import { MAX_ATTACHMENTS } from "@/types/files"
import AttachmentGrid, { type Attachment } from "./attachment-grid"
import {
  fileId,
  isImageOnly,
  toAttachment,
  toFileSource,
  toLinkSource,
  type FileSource,
  type StoredFile,
} from "./file-source"
import type { DraftAttachment, DraftAttachments } from "./use-draft-attachments"

type CommonProps = {
  /* One file turns on the change button and a drop that replaces the file */
  max?: number
  /* Only image/* changes the behavior. A link must then load as an image. */
  accept?: string
  /* Name of one file in the button labels and the viewer title */
  label?: string
}

type EditProps = CommonProps & {
  allowLinks?: boolean
  disabled?: boolean
}

/* Each change uploads and saves at once */
type SavedProps = EditProps & {
  /* Leave out a missing file. Saving from this list then drops its dead ID. */
  files: StoredFile[]
  onSave: (files: FileSource[]) => void
}

/* The form uploads the drafts on submit. See useDraftAttachments. */
type DraftProps = EditProps & {
  drafts: DraftAttachments
}

type ReadOnlyProps = CommonProps & {
  files: StoredFile[]
  readOnly: true
  size?: "default" | "large"
  /* A viewer dialog cannot open on top of another dialog */
  openInNewTab?: boolean
}

export type AttachmentFieldProps = SavedProps | DraftProps | ReadOnlyProps

/* A field that accepts only images shows a link of unknown type as an image */
function withImageType(tile: Attachment, accept: string | undefined) {
  return isImageOnly(accept) && !tile.contentType
    ? { ...tile, contentType: "image/*" }
    : tile
}

function replaceAt(sources: FileSource[], id: string, next: FileSource) {
  return sources.map((item) => (fileId(item) === id ? next : item))
}

export default function AttachmentField(props: AttachmentFieldProps) {
  if ("readOnly" in props) {
    return (
      <AttachmentGrid
        attachments={props.files.map((file) =>
          withImageType(toAttachment(file), props.accept)
        )}
        max={props.max ?? MAX_ATTACHMENTS}
        accept={props.accept}
        label={props.label ?? "Attachment"}
        size={props.size}
        openInNewTab={props.openInNewTab}
        readOnly
      />
    )
  }
  if ("drafts" in props) return <DraftField {...props} />
  return <SavedField {...props} />
}

function SavedField({
  files,
  onSave,
  max = MAX_ATTACHMENTS,
  accept,
  label = "Attachment",
  allowLinks = false,
  disabled = false,
}: SavedProps) {
  const uploadFile = useUploadFile()
  const sources = files.map(toFileSource)
  const isSingle = max === 1

  const upload = useMutation({
    mutationFn: ({ added }: { added: File[]; replaceId?: string }) =>
      Promise.all(added.map(uploadFile)),
    onSuccess: (ids, { replaceId }) => {
      const uploaded = ids.map(
        (storageId): FileSource => ({ kind: "upload", storageId })
      )
      onSave(
        replaceId
          ? replaceAt(sources, replaceId, uploaded[0])
          : [...sources, ...uploaded]
      )
    },
    onError: (error) => toast.error(error.message),
  })
  /* The new file takes the place of the old one, so the spinner replaces its tile */
  const replacingId = upload.isPending ? upload.variables.replaceId : undefined

  return (
    <AttachmentGrid
      attachments={files
        .filter((file) => fileId(file) !== replacingId)
        .map((file) => withImageType(toAttachment(file), accept))}
      max={max}
      accept={accept}
      label={label}
      disabled={disabled}
      pendingCount={upload.isPending ? upload.variables.added.length : 0}
      onAdd={(added) => upload.mutate({ added })}
      onAddLink={
        allowLinks
          ? async (url) => onSave([...sources, await toLinkSource(url, accept)])
          : undefined
      }
      onReplace={
        isSingle
          ? (replaceId, file) => upload.mutate({ added: [file], replaceId })
          : undefined
      }
      onReplaceLink={
        isSingle && allowLinks
          ? async (id, url) =>
              onSave(replaceAt(sources, id, await toLinkSource(url, accept)))
          : undefined
      }
      onRemove={(id) => onSave(sources.filter((item) => fileId(item) !== id))}
    />
  )
}

function draftTile(item: DraftAttachment): Attachment {
  return item.kind === "file"
    ? {
        id: item.id,
        url: item.url,
        contentType: item.file.type,
        size: item.file.size,
        name: item.file.name,
      }
    : {
        id: item.id,
        url: item.url,
        contentType: item.contentType,
        isLink: true,
      }
}

function DraftField({
  drafts,
  max = MAX_ATTACHMENTS,
  accept,
  label = "Attachment",
  allowLinks = false,
  disabled = false,
}: DraftProps) {
  const isSingle = max === 1

  return (
    <AttachmentGrid
      attachments={drafts.items.map((item) =>
        withImageType(draftTile(item), accept)
      )}
      max={max}
      accept={accept}
      label={label}
      disabled={disabled}
      onAdd={drafts.add}
      onAddLink={
        allowLinks
          ? async (url) => drafts.add([await toLinkSource(url, accept)])
          : undefined
      }
      onReplace={isSingle ? drafts.replace : undefined}
      onReplaceLink={
        isSingle && allowLinks
          ? async (id, url) =>
              drafts.replace(id, await toLinkSource(url, accept))
          : undefined
      }
      onRemove={drafts.remove}
    />
  )
}
