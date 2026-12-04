/* Items in a box, each with a picture and the tags of its box */

import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, type QueryCtx } from "./_generated/server"
import {
  cleanName,
  cleanPicture,
  deleteItem,
  getOwnBox,
  listItems,
  listTags,
  requireUserId,
} from "./boxes"
import { replaceFiles } from "./files"
import { fileSourceInput } from "./schema"
import { MAX_ITEMS_PER_BOX } from "../types/box"

async function getOwnItem(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"boxItems">
) {
  const item = await ctx.db.get(id)
  if (!item || item.userId !== userId) {
    throw new ConvexError("Item not found")
  }
  return item
}

/* A tag of another box would show on no filter, so the write rejects it */
async function cleanTagIds(
  ctx: QueryCtx,
  boxId: Id<"boxes">,
  tagIds: Id<"boxTags">[]
) {
  const boxTagIds = new Set((await listTags(ctx, boxId)).map((t) => t._id))
  const unique = [...new Set(tagIds)]
  if (unique.some((id) => !boxTagIds.has(id))) {
    throw new ConvexError("A tag is not in this box")
  }
  return unique
}

export const create = mutation({
  args: {
    boxId: v.id("boxes"),
    name: v.string(),
    /* The client sends the tags of the active filter, so the new item stays in the filtered list */
    tagIds: v.optional(v.array(v.id("boxTags"))),
    /* The mobile form sends the picture with the name, so one call adds the item */
    picture: v.optional(fileSourceInput),
  },
  handler: async (ctx, { boxId, name, tagIds = [], picture }) => {
    const userId = await requireUserId(ctx)
    await getOwnBox(ctx, userId, boxId)

    const items = await listItems(ctx, boxId)
    if (items.length >= MAX_ITEMS_PER_BOX) {
      throw new ConvexError(`A box can have up to ${MAX_ITEMS_PER_BOX} items`)
    }
    return await ctx.db.insert("boxItems", {
      userId,
      boxId,
      name: cleanName(name, "Item name"),
      tagIds: await cleanTagIds(ctx, boxId, tagIds),
      picture: await cleanPicture(ctx, picture ?? null),
    })
  },
})

/* Every field is optional, so an autosave sends only the field that changed */
export const update = mutation({
  args: {
    id: v.id("boxItems"),
    name: v.optional(v.string()),
    /* Null removes the picture */
    picture: v.optional(v.union(fileSourceInput, v.null())),
    /* The whole list replaces the saved list */
    tagIds: v.optional(v.array(v.id("boxTags"))),
  },
  handler: async (ctx, args) => {
    const userId = await requireUserId(ctx)
    const item = await getOwnItem(ctx, userId, args.id)

    const patch: Partial<Doc<"boxItems">> = {}
    if (args.name !== undefined) {
      patch.name = cleanName(args.name, "Item name")
    }
    if (args.picture !== undefined) {
      const picture = await cleanPicture(ctx, args.picture)
      await replaceFiles(ctx, [item.picture], [picture])
      patch.picture = picture
    }
    if (args.tagIds !== undefined) {
      patch.tagIds = await cleanTagIds(ctx, item.boxId, args.tagIds)
    }
    await ctx.db.patch(args.id, patch)
  },
})

export const remove = mutation({
  args: { id: v.id("boxItems") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await deleteItem(ctx, await getOwnItem(ctx, userId, id))
  },
})
