/* Types and helpers for a file that is an upload or a link to a hosted file */

import type { FileSource, resolveFileSource } from "@/convex/files"
import type { Attachment } from "./attachment-grid"

export type { FileSource }

export type LinkSource = Extract<FileSource, { kind: "link" }>

export type StoredFile = NonNullable<
  Awaited<ReturnType<typeof resolveFileSource>>
>

export function fileId(file: FileSource) {
  return file.kind === "upload" ? file.storageId : `link:${file.url}`
}

/* The query adds the URL and the metadata. Save only the fields that the mutation accepts. */
export function toFileSource(file: StoredFile): FileSource {
  return file.kind === "upload"
    ? { kind: "upload", storageId: file.storageId }
    : { kind: "link", url: file.url, contentType: file.contentType }
}

export function toAttachment(file: StoredFile): Attachment {
  return {
    id: fileId(file),
    url: file.url,
    contentType: file.contentType,
    size: file.kind === "upload" ? file.size : undefined,
    isLink: file.kind === "link",
  }
}

export function isImageOnly(accept: string | undefined) {
  return accept === "image/*"
}

const EXTENSION_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  txt: "text/plain",
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  ogg: "audio/ogg",
}

/* Resolve false after the timeout, so a slow host does not block the form */
export function canLoadImage(url: string, timeoutMs = 8000) {
  return new Promise<boolean>((resolve) => {
    const image = new Image()
    const timer = window.setTimeout(() => {
      image.src = ""
      resolve(false)
    }, timeoutMs)
    image.referrerPolicy = "no-referrer"
    image.onload = () => {
      window.clearTimeout(timer)
      resolve(image.naturalWidth > 0)
    }
    image.onerror = () => {
      window.clearTimeout(timer)
      resolve(false)
    }
    image.src = url
  })
}

/* Many image hosts use URLs without an extension, so try to load the link as an image before the extension check */
async function detectLinkType(url: string) {
  const extension = new URL(url).pathname.split(".").at(-1)?.toLowerCase()
  const known = extension ? EXTENSION_TYPES[extension] : undefined
  if (known) return known
  return (await canLoadImage(url)) ? "image/*" : undefined
}

/* Throw an Error with a message for the user when an image-only field gets a link that is not an image */
export async function toLinkSource(
  url: string,
  accept: string | undefined
): Promise<LinkSource> {
  if (!isImageOnly(accept)) {
    return { kind: "link", url, contentType: await detectLinkType(url) }
  }
  if (!(await canLoadImage(url))) {
    throw new Error("This link does not show an image")
  }
  return { kind: "link", url, contentType: "image/*" }
}
