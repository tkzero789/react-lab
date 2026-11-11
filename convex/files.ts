/* File uploads, and the checks that every table with attachments uses */

import { ConvexError, type Infer } from "convex/values"
import type { Id } from "./_generated/dataModel"
import { mutation, type MutationCtx, type QueryCtx } from "./_generated/server"
import type { fileSourceInput } from "./schema"
import { cleanUrl } from "./urls"

export type FileSource = Infer<typeof fileSourceInput>

/* A MIME type, or a range such as image/* for an image link of unknown format */
const CONTENT_TYPE_PATTERN = /^[a-z]+\/[\w.+*-]{1,80}$/i

export function uploadIds(sources: (FileSource | undefined)[]) {
  return sources.flatMap((source) =>
    source?.kind === "upload" ? [source.storageId] : []
  )
}

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl()
  },
})

/* Todo images are stored as plain strings. Skip IDs that are not valid or that point to a deleted file. */
export async function deleteFiles(ctx: MutationCtx, ids: string[]) {
  for (const id of ids) {
    const storageId = ctx.db.system.normalizeId("_storage", id)
    if (storageId && (await ctx.db.system.get("_storage", storageId))) {
      await ctx.storage.delete(storageId)
    }
  }
}

export async function getFileObject(ctx: QueryCtx, storageId: Id<"_storage">) {
  const metadata = await ctx.db.system.get("_storage", storageId)
  if (!metadata) return null

  const url = await ctx.storage.getUrl(storageId)

  return {
    url,
    storageId: metadata._id,
    contentType: metadata.contentType,
    size: metadata.size,
    sha256: metadata.sha256,
    creationTime: metadata._creationTime,
  }
}

/* Null means that the uploaded file is gone. A link has no size, because the server does not fetch it. */
export async function resolveFileSource(ctx: QueryCtx, source: FileSource) {
  if (source.kind === "link") return source
  const file = await getFileObject(ctx, source.storageId)
  if (!file) return null
  return {
    kind: source.kind,
    storageId: file.storageId,
    url: file.url,
    contentType: file.contentType,
    size: file.size,
  }
}

/* The clients hide a missing file, so the result leaves it out too */
export async function resolveFileSources(ctx: QueryCtx, sources: FileSource[]) {
  const files = await Promise.all(
    sources.map((source) => resolveFileSource(ctx, source))
  )
  return files.flatMap((file) => (file ? [file] : []))
}

async function cleanFileSource(
  ctx: QueryCtx,
  source: FileSource,
  imageOnly: boolean
): Promise<FileSource | null> {
  if (source.kind === "link") {
    const contentType = source.contentType?.trim().toLowerCase()
    return {
      kind: "link",
      url: cleanUrl(source.url),
      /* The server cannot fetch a link, so it keeps the type that the client found */
      contentType:
        contentType && CONTENT_TYPE_PATTERN.test(contentType)
          ? contentType
          : imageOnly
            ? "image/*"
            : undefined,
    }
  }
  const metadata = await ctx.db.system.get("_storage", source.storageId)
  if (!metadata) return null
  if (imageOnly && !metadata.contentType?.startsWith("image/")) {
    throw new ConvexError("The file must be an image")
  }
  return { kind: "upload", storageId: source.storageId }
}

/* A missing upload drops out without an error. A client can send an old list that has a deleted file. */
export async function cleanFileSources(
  ctx: QueryCtx,
  sources: FileSource[],
  { max, imageOnly = false }: { max: number; imageOnly?: boolean }
) {
  if (sources.length > max) {
    throw new ConvexError(
      max === 1 ? "You can add only one file" : `You can add up to ${max} files`
    )
  }

  const seen = new Set<string>()
  const clean: FileSource[] = []
  for (const source of sources) {
    const item = await cleanFileSource(ctx, source, imageOnly)
    if (!item) continue
    const key = item.kind === "upload" ? item.storageId : item.url
    if (seen.has(key)) continue
    seen.add(key)
    clean.push(item)
  }
  return clean
}

/* Delete the uploads that the previous value has and the next value does not */
export async function replaceFiles(
  ctx: MutationCtx,
  previous: (FileSource | undefined)[],
  next: (FileSource | undefined)[]
) {
  const kept = new Set<string>(uploadIds(next))
  await deleteFiles(
    ctx,
    uploadIds(previous).filter((id) => !kept.has(id))
  )
}
