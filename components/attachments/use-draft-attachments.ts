"use client"

/* Attachments of a form that is not saved yet. Files stay in the browser until the form calls upload. */

import React from "react"
import { useUploadFile } from "@/hooks/use-upload-file"
import { fileId, type FileSource, type LinkSource } from "./file-source"

export type DraftAttachment =
  /* The object URL shows the preview. Revoke it when the file leaves the form. */
  | { kind: "file"; id: string; file: File; url: string }
  | (LinkSource & { id: string })

function toDraft(item: File | LinkSource): DraftAttachment {
  return item instanceof File
    ? {
        kind: "file",
        id: crypto.randomUUID(),
        file: item,
        url: URL.createObjectURL(item),
      }
    : { ...item, id: fileId(item) }
}

function revoke(item: DraftAttachment | undefined) {
  if (item?.kind === "file") URL.revokeObjectURL(item.url)
}

export function useDraftAttachments() {
  const [items, setItems] = React.useState<DraftAttachment[]>([])
  const uploadFile = useUploadFile()

  /* The cleanup runs on unmount and needs the latest items */
  const itemsRef = React.useRef(items)
  React.useEffect(() => {
    itemsRef.current = items
  })
  React.useEffect(
    () => () => {
      for (const item of itemsRef.current) revoke(item)
    },
    []
  )

  /* Create the object URLs here, not in a state updater. Strict mode runs an updater twice. */
  function add(added: (File | LinkSource)[]) {
    const drafts = added.map(toDraft)
    setItems((prev) => [...prev, ...drafts])
  }

  function replace(id: string, next: File | LinkSource) {
    revoke(items.find((item) => item.id === id))
    const draft = toDraft(next)
    setItems((prev) => prev.map((item) => (item.id === id ? draft : item)))
  }

  function remove(id: string) {
    revoke(items.find((item) => item.id === id))
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  function upload() {
    return Promise.all(
      items.map(async (item): Promise<FileSource> => {
        if (item.kind !== "file") {
          return { kind: "link", url: item.url, contentType: item.contentType }
        }
        return { kind: "upload", storageId: await uploadFile(item.file) }
      })
    )
  }

  return { items, add, replace, remove, upload }
}

export type DraftAttachments = ReturnType<typeof useDraftAttachments>
