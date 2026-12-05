/* Items with a picture and tags. An item is in one box or in none. */

import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import {
  cleanName,
  cleanPicture,
  deleteItem,
  getOwnBox,
  listAllItems,
  listItems,
  listTags,
  requireUserId,
  resolvePicture,
} from "./boxes"
import { replaceFiles } from "./files"
import { fileSourceInput } from "./schema"
import { getCurrentUserId } from "./users"
import { MAX_ITEMS } from "../types/box"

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

/* A selection can hold every item, so the batch limit is the item limit */
const itemIdsInput = v.array(v.id("boxItems"))

async function getOwnItems(
  ctx: QueryCtx,
  userId: Id<"users">,
  ids: Id<"boxItems">[]
) {
  const unique = [...new Set(ids)]
  if (unique.length > MAX_ITEMS) {
    throw new ConvexError(`Select up to ${MAX_ITEMS} items`)
  }
  return await Promise.all(unique.map((id) => getOwnItem(ctx, userId, id)))
}

async function cleanTagIds(
  ctx: QueryCtx,
  userId: Id<"users">,
  tagIds: Id<"boxTags">[]
) {
  const ownTagIds = new Set((await listTags(ctx, userId)).map((t) => t._id))
  const unique = [...new Set(tagIds)]
  if (unique.some((id) => !ownTagIds.has(id))) {
    throw new ConvexError("Tag not found")
  }
  return unique
}

/* Null takes the item out of its box */
async function cleanBoxId(
  ctx: QueryCtx,
  userId: Id<"users">,
  boxId: Id<"boxes"> | null | undefined
) {
  if (!boxId) return undefined
  await getOwnBox(ctx, userId, boxId)
  return boxId
}

/* A box ID lists the items of that box. The index starts with the user, so a box of another user lists nothing. */
export const list = query({
  args: {
    scope: v.union(v.literal("all"), v.literal("unboxed"), v.id("boxes")),
  },
  handler: async (ctx, { scope }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    const items =
      scope === "all"
        ? await listAllItems(ctx, userId)
        : await listItems(ctx, userId, scope === "unboxed" ? undefined : scope)
    return await Promise.all(
      items.map(async ({ userId, picture, ...item }) => ({
        ...item,
        pictureFile: await resolvePicture(ctx, picture),
      }))
    )
  },
})

export const create = mutation({
  args: {
    /* Omit the box to add the item to the Unboxed list */
    boxId: v.optional(v.id("boxes")),
    name: v.string(),
    /* The client sends the tags of the active filter, so the new item stays in the filtered list */
    tagIds: v.optional(v.array(v.id("boxTags"))),
    /* The mobile form sends the picture with the name, so one call adds the item */
    picture: v.optional(fileSourceInput),
  },
  handler: async (ctx, { boxId, name, tagIds = [], picture }) => {
    const userId = await requireUserId(ctx)
    const items = await listAllItems(ctx, userId)
    if (items.length >= MAX_ITEMS) {
      throw new ConvexError(`You can have up to ${MAX_ITEMS} items`)
    }
    return await ctx.db.insert("boxItems", {
      userId,
      boxId: await cleanBoxId(ctx, userId, boxId),
      name: cleanName(name, "Item name"),
      tagIds: await cleanTagIds(ctx, userId, tagIds),
      picture: await cleanPicture(ctx, picture ?? null),
    })
  },
})

/* Every field is optional, so an autosave sends only the field that changed */
export const update = mutation({
  args: {
    id: v.id("boxItems"),
    name: v.optional(v.string()),
    /* Null takes the item out of its box */
    boxId: v.optional(v.union(v.id("boxes"), v.null())),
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
    if (args.boxId !== undefined) {
      patch.boxId = await cleanBoxId(ctx, userId, args.boxId)
    }
    if (args.picture !== undefined) {
      const picture = await cleanPicture(ctx, args.picture)
      await replaceFiles(ctx, [item.picture], [picture])
      patch.picture = picture
    }
    if (args.tagIds !== undefined) {
      patch.tagIds = await cleanTagIds(ctx, userId, args.tagIds)
    }
    await ctx.db.patch(args.id, patch)
  },
})

export const move = mutation({
  args: {
    ids: itemIdsInput,
    /* Null moves the items to the Unboxed list */
    boxId: v.union(v.id("boxes"), v.null()),
  },
  handler: async (ctx, { ids, boxId }) => {
    const userId = await requireUserId(ctx)
    const target = await cleanBoxId(ctx, userId, boxId)
    for (const item of await getOwnItems(ctx, userId, ids)) {
      if (item.boxId !== target) {
        await ctx.db.patch(item._id, { boxId: target })
      }
    }
  },
})

export const remove = mutation({
  args: { id: v.id("boxItems") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await deleteItem(ctx, await getOwnItem(ctx, userId, id))
  },
})

export const removeMany = mutation({
  args: { ids: itemIdsInput },
  handler: async (ctx, { ids }) => {
    const userId = await requireUserId(ctx)
    for (const item of await getOwnItems(ctx, userId, ids)) {
      await deleteItem(ctx, item)
    }
  },
})
