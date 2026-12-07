/* Grocery items. An item can be in many groups or in none. */
import { v } from "convex/values"
import { mutation, query } from "./_generated/server"
import { getCurrentUserId } from "./users"

/* One emoji can be a ZWJ sequence of many UTF-16 code units */
const MAX_EMOJI_LENGTH = 16

/* Null clears the emoji. Update keeps the emoji when the field is left out. */
const emojiArg = v.optional(v.union(v.string(), v.null()))

function checkEmoji(emoji: string | null | undefined) {
  if (emoji && emoji.length > MAX_EMOJI_LENGTH)
    throw new Error("Emoji is too long")
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    return await ctx.db
      .query("groceryItems")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
  },
})

export const add = mutation({
  args: {
    name: v.string(),
    quantity: v.string(),
    price: v.number(),
    groupIds: v.array(v.id("groceryGroups")),
    emoji: emojiArg,
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new Error("Not authenticated")
    checkEmoji(args.emoji)
    return await ctx.db.insert("groceryItems", {
      name: args.name,
      quantity: args.quantity,
      price: args.price,
      checked: false,
      groupIds: args.groupIds,
      emoji: args.emoji ?? undefined,
      userId,
    })
  },
})

export const update = mutation({
  args: {
    id: v.id("groceryItems"),
    name: v.string(),
    quantity: v.string(),
    price: v.number(),
    groupIds: v.array(v.id("groceryGroups")),
    emoji: emojiArg,
  },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new Error("Not authenticated")
    checkEmoji(args.emoji)
    const item = await ctx.db.get("groceryItems", args.id)
    if (!item || item.userId !== userId) return
    await ctx.db.patch("groceryItems", args.id, {
      name: args.name,
      quantity: args.quantity,
      price: args.price,
      groupIds: args.groupIds,
      /* Patch removes a field that is set to undefined */
      ...(args.emoji !== undefined && { emoji: args.emoji ?? undefined }),
    })
  },
})

export const toggleChecked = mutation({
  args: { id: v.id("groceryItems") },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new Error("Not authenticated")
    const item = await ctx.db.get("groceryItems", args.id)
    if (!item || item.userId !== userId) return
    await ctx.db.patch("groceryItems", args.id, { checked: !item.checked })
  },
})

export const remove = mutation({
  args: { id: v.id("groceryItems") },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new Error("Not authenticated")
    const item = await ctx.db.get("groceryItems", args.id)
    if (!item || item.userId !== userId) return
    await ctx.db.delete("groceryItems", args.id)
  },
})

/* Clears the whole list, so the groups go too */
export const removeAll = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new Error("Not authenticated")
    const items = await ctx.db
      .query("groceryItems")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
    for (const item of items) {
      await ctx.db.delete("groceryItems", item._id)
    }
    const groups = await ctx.db
      .query("groceryGroups")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
    for (const group of groups) {
      await ctx.db.delete("groceryGroups", group._id)
    }
  },
})
