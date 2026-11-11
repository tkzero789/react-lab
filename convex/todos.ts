/* Todos of a user, with their attachments */

import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { getCurrentUserId } from "./users"
import {
  cleanFileSources,
  deleteFiles,
  getFileObject,
  replaceFiles,
  resolveFileSources,
  uploadIds,
  type FileSource,
} from "./files"
import { coordinatesInput, fileSourceInput } from "./schema"
import { getOwnList } from "./todoLists"
import { MAX_ATTACHMENTS } from "../types/files"

/* The image field holds storage IDs as plain strings, so skip a string that is not a valid ID */
export function legacySources(ctx: QueryCtx, ids: string[]): FileSource[] {
  return ids.flatMap((id) => {
    const storageId = ctx.db.system.normalizeId("_storage", id)
    return storageId ? [{ kind: "upload" as const, storageId }] : []
  })
}

/* A todo from before the backfill has no attachments field */
function todoSources(ctx: QueryCtx, todo: Doc<"todos">) {
  return todo.attachments ?? legacySources(ctx, todo.image)
}

/* An old mobile build sends only storage IDs. Keep the links, because that build does not show them. */
function mergeLegacyImage(current: FileSource[], ids: Id<"_storage">[]) {
  const wanted = new Set<string>(ids)
  const kept = current.filter(
    (item) => item.kind === "link" || wanted.has(item.storageId)
  )
  const known = new Set<string>(uploadIds(kept))
  const added = ids
    .filter((id) => !known.has(id))
    .map((storageId): FileSource => ({ kind: "upload", storageId }))
  return [...kept, ...added]
}

/* Write the image field too, so an old mobile build still sees the uploads */
async function cleanAttachments(ctx: QueryCtx, sources: FileSource[]) {
  const attachments = await cleanFileSources(ctx, sources, {
    max: MAX_ATTACHMENTS,
  })
  return { attachments, image: uploadIds(attachments) }
}

export const list = query({
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []

    const todos = await ctx.db
      .query("todos")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()

    return await Promise.all(
      todos.map(async (todo) => ({
        ...todo,
        files: await resolveFileSources(ctx, todoSources(ctx, todo)),
        /* An old mobile build reads this field */
        imageObject: await Promise.all(
          todo.image.map((item) => getFileObject(ctx, item as Id<"_storage">))
        ),
      }))
    )
  },
})

export const add = mutation({
  args: {
    text: v.string(),
    note: v.optional(v.string()),
    date: v.number(),
    location: v.string(),
    coordinates: v.optional(coordinatesInput),
    attachments: v.optional(v.array(fileSourceInput)),
    /* An old mobile build sends this field instead of attachments */
    image: v.optional(v.array(v.id("_storage"))),
    listId: v.optional(v.id("todoLists")),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    if (args.listId) await getOwnList(ctx, userId, args.listId)

    return await ctx.db.insert("todos", {
      userId,
      text: args.text,
      note: args.note?.trim() || undefined,
      status: "todo",
      date: args.date,
      location: args.location,
      coordinates: args.location ? args.coordinates : undefined,
      ...(await cleanAttachments(
        ctx,
        args.attachments ?? legacySources(ctx, args.image ?? [])
      )),
      listId: args.listId,
    })
  },
})

/* Every field is optional, so an autosave sends only the field that changed */
export const update = mutation({
  args: {
    id: v.id("todos"),
    text: v.optional(v.string()),
    /* An empty string removes the note */
    note: v.optional(v.string()),
    date: v.optional(v.number()),
    location: v.optional(v.string()),
    /* Null removes the pin */
    coordinates: v.optional(v.union(coordinatesInput, v.null())),
    attachments: v.optional(v.array(fileSourceInput)),
    /* An old mobile build sends this field instead of attachments */
    image: v.optional(v.array(v.id("_storage"))),
    /* Null takes the todo out of its list */
    listId: v.optional(v.union(v.id("todoLists"), v.null())),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")

    const todo = await ctx.db.get(args.id)
    if (!todo || todo.userId !== userId) {
      throw new ConvexError("Todo not found")
    }
    if (args.listId) await getOwnList(ctx, userId, args.listId)

    /* Patch removes a field set to undefined. Send listId, coordinates, and note only when they change. */
    const { id, listId, coordinates, note, image, attachments, ...fields } =
      args
    const patch: Partial<Doc<"todos">> = fields
    if (attachments !== undefined || image !== undefined) {
      const current = todoSources(ctx, todo)
      const next = await cleanAttachments(
        ctx,
        attachments ?? mergeLegacyImage(current, image ?? [])
      )
      await replaceFiles(ctx, current, next.attachments)
      Object.assign(patch, next)
    }
    if (listId !== undefined) patch.listId = listId ?? undefined
    if (note !== undefined) patch.note = note.trim() || undefined

    /* The mobile app sends the location on every save. Only new text without a pin drops the old pin. */
    const isNewText =
      args.location !== undefined && args.location !== todo.location
    if (coordinates !== undefined) patch.coordinates = coordinates ?? undefined
    else if (isNewText) patch.coordinates = undefined

    return await ctx.db.patch(id, patch)
  },
})

export const setStatus = mutation({
  args: {
    id: v.id("todos"),
    status: v.union(v.literal("todo"), v.literal("completed")),
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")

    const todo = await ctx.db.get(args.id)
    if (!todo || todo.userId !== userId) {
      throw new ConvexError("Todo not found")
    }

    return await ctx.db.patch(args.id, { status: args.status })
  },
})

export const remove = mutation({
  args: { id: v.id("todos") },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")

    const todo = await ctx.db.get(args.id)
    if (!todo || todo.userId !== userId) {
      throw new ConvexError("Todo not found")
    }

    await deleteFiles(ctx, uploadIds(todoSources(ctx, todo)))
    await ctx.db.delete(args.id)
  },
})
