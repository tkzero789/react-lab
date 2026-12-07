/* Grocery groups, such as a recipe or a repair job, that collect grocery items */
import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import { mutation, query, type QueryCtx } from "./_generated/server"
import { getCurrentUserId } from "./users"
import { MAX_GROUP_NAME_LENGTH } from "../types/grocery"

async function listGroups(ctx: QueryCtx, userId: Id<"users">) {
  return await ctx.db
    .query("groceryGroups")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect()
}

/* The clients treat "Beef Pasta" and "beefpasta" as the same name, so the server does too */
function normalizeName(name: string) {
  return name.replace(/\s+/g, "").toLowerCase()
}

function cleanGroupName(value: string, otherGroups: Doc<"groceryGroups">[]) {
  const name = value.trim()
  if (!name || name.length > MAX_GROUP_NAME_LENGTH) {
    throw new ConvexError(
      `A group name must be 1 to ${MAX_GROUP_NAME_LENGTH} characters`
    )
  }
  const normalized = normalizeName(name)
  if (otherGroups.some((g) => normalizeName(g.name) === normalized)) {
    throw new ConvexError(`"${name}" is already a group`)
  }
  return name
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    return await listGroups(ctx, userId)
  },
})

export const add = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new Error("Not authenticated")
    const name = cleanGroupName(args.name, await listGroups(ctx, userId))
    return await ctx.db.insert("groceryGroups", { name, userId })
  },
})

export const rename = mutation({
  args: { id: v.id("groceryGroups"), name: v.string() },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new Error("Not authenticated")
    const group = await ctx.db.get("groceryGroups", args.id)
    if (!group || group.userId !== userId) return

    const otherGroups = (await listGroups(ctx, userId)).filter(
      (g) => g._id !== args.id
    )
    await ctx.db.patch("groceryGroups", args.id, {
      name: cleanGroupName(args.name, otherGroups),
    })
  },
})

/* The items of the group stay on the list without the group */
export const remove = mutation({
  args: { id: v.id("groceryGroups") },
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new Error("Not authenticated")
    const group = await ctx.db.get("groceryGroups", args.id)
    if (!group || group.userId !== userId) return

    const items = await ctx.db
      .query("groceryItems")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect()
    for (const item of items) {
      if (item.groupIds.includes(args.id)) {
        await ctx.db.patch("groceryItems", item._id, {
          groupIds: item.groupIds.filter((id) => id !== args.id),
        })
      }
    }
    await ctx.db.delete("groceryGroups", args.id)
  },
})
