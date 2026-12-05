/* Tags that the user puts on items in any box */

import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { listAllItems, listTags, requireUserId } from "./boxes"
import { getCurrentUserId } from "./users"
import { MAX_TAG_LENGTH, MAX_TAGS } from "../types/box"

async function getOwnTag(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"boxTags">
) {
  const tag = await ctx.db.get(id)
  if (!tag || tag.userId !== userId) {
    throw new ConvexError("Tag not found")
  }
  return tag
}

/* Two tags with the same name look like one tag in the filter */
function cleanTagName(value: string, otherTags: Doc<"boxTags">[]) {
  const name = value.trim()
  if (!name || name.length > MAX_TAG_LENGTH) {
    throw new ConvexError(`A tag must be 1 to ${MAX_TAG_LENGTH} characters`)
  }
  if (otherTags.some((t) => t.name.toLowerCase() === name.toLowerCase())) {
    throw new ConvexError(`You already have a tag named ${name}`)
  }
  return name
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    return (await listTags(ctx, userId)).map(
      ({ _id, _creationTime, name }) => ({
        _id,
        _creationTime,
        name,
      })
    )
  },
})

export const create = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const userId = await requireUserId(ctx)
    const tags = await listTags(ctx, userId)
    if (tags.length >= MAX_TAGS) {
      throw new ConvexError(`You can have up to ${MAX_TAGS} tags`)
    }
    return await ctx.db.insert("boxTags", {
      userId,
      name: cleanTagName(name, tags),
    })
  },
})

export const rename = mutation({
  args: { id: v.id("boxTags"), name: v.string() },
  handler: async (ctx, { id, name }) => {
    const userId = await requireUserId(ctx)
    await getOwnTag(ctx, userId, id)

    const otherTags = (await listTags(ctx, userId)).filter((t) => t._id !== id)
    await ctx.db.patch(id, { name: cleanTagName(name, otherTags) })
  },
})

/* The items stay. They only lose the tag. */
export const remove = mutation({
  args: { id: v.id("boxTags") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    await getOwnTag(ctx, userId, id)

    for (const item of await listAllItems(ctx, userId)) {
      if (item.tagIds.includes(id)) {
        await ctx.db.patch(item._id, {
          tagIds: item.tagIds.filter((tagId) => tagId !== id),
        })
      }
    }
    await ctx.db.delete(id)
  },
})
