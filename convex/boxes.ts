/* Storage boxes and suitcases with their items and tags, and the input checks that all box modules share */

import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import {
  cleanFileSources,
  deleteFiles,
  replaceFiles,
  resolveFileSources,
  uploadIds,
  type FileSource,
} from "./files"
import { fileSourceInput } from "./schema"
import { getCurrentUserId } from "./users"
import { MAX_BOXES, MAX_NAME_LENGTH } from "../types/box"

export async function requireUserId(ctx: QueryCtx | MutationCtx) {
  const userId = await getCurrentUserId(ctx)
  if (!userId) throw new ConvexError("Not authenticated")
  return userId
}

export async function getOwnBox(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"boxes">
) {
  const box = await ctx.db.get(id)
  if (!box || box.userId !== userId) {
    throw new ConvexError("Box not found")
  }
  return box
}

export function cleanName(value: string, label: string) {
  const name = value.trim()
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw new ConvexError(`${label} must be 1 to ${MAX_NAME_LENGTH} characters`)
  }
  return name
}

/* Null removes the picture */
export async function cleanPicture(ctx: QueryCtx, picture: FileSource | null) {
  const [clean] = await cleanFileSources(ctx, picture ? [picture] : [], {
    max: 1,
    imageOnly: true,
  })
  return clean
}

export async function resolvePicture(
  ctx: QueryCtx,
  picture: FileSource | undefined
) {
  const [file] = await resolveFileSources(ctx, picture ? [picture] : [])
  return file ?? null
}

/* The item count of a box is bounded by MAX_ITEMS_PER_BOX */
export async function listItems(ctx: QueryCtx, boxId: Id<"boxes">) {
  return await ctx.db
    .query("boxItems")
    .withIndex("by_box", (q) => q.eq("boxId", boxId))
    .collect()
}

/* The tag count of a box is bounded by MAX_TAGS_PER_BOX */
export async function listTags(ctx: QueryCtx, boxId: Id<"boxes">) {
  return await ctx.db
    .query("boxTags")
    .withIndex("by_box", (q) => q.eq("boxId", boxId))
    .collect()
}

async function listBoxes(ctx: QueryCtx, userId: Id<"users">) {
  return await ctx.db
    .query("boxes")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect()
}

export async function deleteItem(ctx: MutationCtx, item: Doc<"boxItems">) {
  await deleteFiles(ctx, uploadIds([item.picture]))
  await ctx.db.delete(item._id)
}

/* The list has no item counts, because a count reads every item of every box */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    const boxes = await listBoxes(ctx, userId)
    return await Promise.all(
      boxes.map(async ({ userId, picture, ...box }) => ({
        ...box,
        pictureFile: await resolvePicture(ctx, picture),
      }))
    )
  },
})

/* Null means that the box is gone or belongs to another user, so the client shows a not found state */
export const get = query({
  args: { id: v.id("boxes") },
  handler: async (ctx, { id }) => {
    const currentUserId = await getCurrentUserId(ctx)
    if (!currentUserId) return null
    const box = await ctx.db.get(id)
    if (!box || box.userId !== currentUserId) return null

    const { userId, picture, ...fields } = box
    const tags = (await listTags(ctx, id)).map(({ userId, ...tag }) => tag)
    const items = await Promise.all(
      (await listItems(ctx, id)).map(async ({ userId, picture, ...item }) => ({
        ...item,
        pictureFile: await resolvePicture(ctx, picture),
      }))
    )
    return {
      ...fields,
      pictureFile: await resolvePicture(ctx, picture),
      tags,
      items,
    }
  },
})

export const create = mutation({
  args: {
    name: v.string(),
    /* The mobile form sends the picture with the name, so one call adds the box */
    picture: v.optional(fileSourceInput),
  },
  handler: async (ctx, { name, picture }) => {
    const userId = await requireUserId(ctx)
    const boxes = await listBoxes(ctx, userId)
    if (boxes.length >= MAX_BOXES) {
      throw new ConvexError(`You can have up to ${MAX_BOXES} boxes`)
    }
    return await ctx.db.insert("boxes", {
      userId,
      name: cleanName(name, "Box name"),
      picture: await cleanPicture(ctx, picture ?? null),
    })
  },
})

/* Every field is optional, so an autosave sends only the field that changed */
export const update = mutation({
  args: {
    id: v.id("boxes"),
    name: v.optional(v.string()),
    /* Null removes the picture */
    picture: v.optional(v.union(fileSourceInput, v.null())),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const box = await getOwnBox(ctx, userId, args.id)

    const patch: Partial<Doc<"boxes">> = {}
    if (args.name !== undefined) patch.name = cleanName(args.name, "Box name")
    if (args.picture !== undefined) {
      const picture = await cleanPicture(ctx, args.picture)
      await replaceFiles(ctx, [box.picture], [picture])
      patch.picture = picture
    }
    await ctx.db.patch(args.id, patch)
  },
})

/* The items and the tags belong to the box, so they go with it */
export const remove = mutation({
  args: { id: v.id("boxes") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    const box = await getOwnBox(ctx, userId, id)

    for (const item of await listItems(ctx, id)) {
      await deleteItem(ctx, item)
    }
    for (const tag of await listTags(ctx, id)) {
      await ctx.db.delete(tag._id)
    }
    await deleteFiles(ctx, uploadIds([box.picture]))
    await ctx.db.delete(id)
  },
})
