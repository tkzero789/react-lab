/* Tags that each box defines for its own items */

import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, type QueryCtx } from "./_generated/server"
import { getOwnBox, listItems, listTags, requireUserId } from "./boxes"
import { MAX_TAG_LENGTH, MAX_TAGS_PER_BOX } from "../types/box"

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
    throw new ConvexError(`This box already has a tag named ${name}`)
  }
  return name
}

export const create = mutation({
  args: { boxId: v.id("boxes"), name: v.string() },
  handler: async (ctx, { boxId, name }) => {
    const userId = await requireUserId(ctx)
    await getOwnBox(ctx, userId, boxId)

    const tags = await listTags(ctx, boxId)
    if (tags.length >= MAX_TAGS_PER_BOX) {
      throw new ConvexError(`A box can have up to ${MAX_TAGS_PER_BOX} tags`)
    }
    return await ctx.db.insert("boxTags", {
      userId,
      boxId,
      name: cleanTagName(name, tags),
    })
  },
})

export const rename = mutation({
  args: { id: v.id("boxTags"), name: v.string() },
  handler: async (ctx, { id, name }) => {
    const userId = await requireUserId(ctx)
    const tag = await getOwnTag(ctx, userId, id)

    const otherTags = (await listTags(ctx, tag.boxId)).filter(
      (t) => t._id !== id
    )
    await ctx.db.patch(id, { name: cleanTagName(name, otherTags) })
  },
})

/* The items stay. They only lose the tag. */
export const remove = mutation({
  args: { id: v.id("boxTags") },
  handler: async (ctx, { id }) => {
    const userId = await requireUserId(ctx)
    const tag = await getOwnTag(ctx, userId, id)

    for (const item of await listItems(ctx, tag.boxId)) {
      if (item.tagIds.includes(id)) {
        await ctx.db.patch(item._id, {
          tagIds: item.tagIds.filter((tagId) => tagId !== id),
        })
      }
    }
    await ctx.db.delete(id)
  },
})
