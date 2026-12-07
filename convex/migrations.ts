/**
 * Convex migrations — command reference
 * (runs against the DEV deployment unless add `--prod`)
 *
 * Run a migration via its dedicated runner (no args needed):
 *   npx convex run migrations:runsetMigration
 *
 * Run a migration via the generic runner (PowerShell quoting):
 *   npx convex run migrations:run --% "{\"fn\": \"migrations:setMigration\"}"
 *
 * Run against production:
 *   npx convex run migrations:runsetMigration --prod
 *
 * Run a series of migrations in order:
 *   npx convex run migrations:run --% "{\"fn\": \"migrations:setMigration\", \"next\": [\"migrations:anotherMigration\"]}"
 *
 * Check a migration's status / progress:
 *   npx convex run migrations:run --% "{\"fn\": \"migrations:setMigration\", \"dryRun\": true, \"reset\": true}"
 *
 * Restart a migration from the beginning (clears saved progress):
 *   npx convex run migrations:run --% "{\"fn\": \"migrations:setMigration\", \"cursor\": null}"
 *
 * Cancel an in-progress migration:
 *   npx convex run migrations:cancel --% "{\"name\": \"migrations:setMigration\"}"
 *
 * After editing the schema/migration, push code so the runner exists:
 *   npx convex dev        (watch mode)   |   npx convex codegen   (one-off)
 **/

import { Migrations } from "@convex-dev/migrations"
import { components, internal } from "./_generated/api"
import { DataModel, Doc, Id } from "./_generated/dataModel"
import { MutationCtx } from "./_generated/server"
import { legacySources } from "./todos"
import { toTransactionLink } from "./transactions"

export const migrations = new Migrations<DataModel>(components.migrations)
export const run = migrations.runner()

export const setMigration = migrations.define({
  table: "todos",
  migrateOne: async (ctx, todo) => {
    await ctx.db.patch("todos", todo._id, { text: "" })
  },
})

export const runSetMigration = migrations.runner(
  internal.migrations.setMigration
)

/* Copy the storage IDs of the image field into attachments, so every todo has the new field */
export const backfillTodoAttachments = migrations.define({
  table: "todos",
  migrateOne: async (ctx, todo) => {
    if (todo.attachments !== undefined) return
    return { attachments: legacySources(ctx, todo.image) }
  },
})

export const runBackfillTodoAttachments = migrations.runner(
  internal.migrations.backfillTodoAttachments
)

/* Give each finance link an empty label in place of a missing one, and remove its emoji */
export const backfillTransactionLinks = migrations.define({
  table: "transactions",
  migrateOne: async (_ctx, transaction) => {
    const links = transaction.links
    if (!links?.some((link) => link.label === undefined || "emoji" in link)) {
      return
    }
    return { links: links.map(toTransactionLink) }
  },
})

export const runBackfillTransactionLinks = migrations.runner(
  internal.migrations.backfillTransactionLinks
)

/* Connections from before permissions could edit trips only, so they keep that access */
export const backfillMcpTokenPermissions = migrations.define({
  table: "mcpTokens",
  migrateOne: async (_ctx, token) => {
    if (token.permissions !== undefined) return
    return { permissions: { trips: "write" as const } }
  },
})

export const backfillOauthGrantPermissions = migrations.define({
  table: "oauthGrants",
  migrateOne: async (_ctx, grant) => {
    if (grant.permissions !== undefined) return
    return { permissions: { trips: "write" as const } }
  },
})

export const runBackfillMcpPermissions = migrations.runner([
  internal.migrations.backfillMcpTokenPermissions,
  internal.migrations.backfillOauthGrantPermissions,
])

const LEGACY_ACCOUNT_NAMES = {
  credit: "Credit card",
  debit: "Debit card",
  cash: "Cash",
} as const

/* Each payment method becomes one account per user. The query sees the inserts of the same batch, so a user gets one account per method. */
export const backfillTransactionAccounts = migrations.define({
  table: "transactions",
  migrateOne: async (ctx, transaction) => {
    if (transaction.type !== "expense" || !transaction.paymentMethod) return
    if (transaction.accountId) return { paymentMethod: undefined }
    const kind = transaction.paymentMethod
    const name = LEGACY_ACCOUNT_NAMES[kind]
    const accounts = await ctx.db
      .query("accounts")
      .withIndex("by_user", (q) => q.eq("userId", transaction.userId))
      .collect()
    const accountId =
      accounts.find((a) => a.kind === kind && a.name === name)?._id ??
      (await ctx.db.insert("accounts", {
        userId: transaction.userId,
        name,
        kind,
      }))
    return { accountId, paymentMethod: undefined }
  },
})

export const runBackfillTransactionAccounts = migrations.runner(
  internal.migrations.backfillTransactionAccounts
)

/* Tags are shared across boxes. A box tag merges into a shared tag of the same user with the same name, or becomes that shared tag. */
export const mergeBoxTags = migrations.define({
  table: "boxTags",
  migrateOne: async (ctx, tag) => {
    if (tag.boxId === undefined) return
    const name = tag.name.toLowerCase()
    const tags = await ctx.db
      .query("boxTags")
      .withIndex("by_user", (q) => q.eq("userId", tag.userId))
      .collect()
    const shared = tags.find(
      (t) => t.boxId === undefined && t.name.toLowerCase() === name
    )
    if (!shared) return { boxId: undefined }

    const items = await ctx.db
      .query("boxItems")
      .withIndex("by_user_and_box", (q) =>
        q.eq("userId", tag.userId).eq("boxId", tag.boxId)
      )
      .collect()
    for (const item of items) {
      if (!item.tagIds.includes(tag._id)) continue
      const tagIds = item.tagIds.map((id) => (id === tag._id ? shared._id : id))
      await ctx.db.patch("boxItems", item._id, { tagIds: [...new Set(tagIds)] })
    }
    await ctx.db.delete("boxTags", tag._id)
  },
})

export const runMergeBoxTags = migrations.runner(
  internal.migrations.mergeBoxTags
)

/* Convex cannot rename a table, so the copy finds a group by user and name. A rerun then reuses the group. */
async function findOrCreateGroceryGroup(ctx: MutationCtx, dish: Doc<"dishes">) {
  const groups = await ctx.db
    .query("groceryGroups")
    .withIndex("by_user", (q) => q.eq("userId", dish.userId))
    .collect()
  return (
    groups.find((g) => g.name === dish.name)?._id ??
    (await ctx.db.insert("groceryGroups", {
      userId: dish.userId,
      name: dish.name,
    }))
  )
}

export const copyGroceryItems = migrations.define({
  table: "ingredients",
  migrateOne: async (ctx, ingredient) => {
    const groupIds: Id<"groceryGroups">[] = []
    for (const dishId of ingredient.dishIds) {
      const dish = await ctx.db.get("dishes", dishId)
      if (dish) groupIds.push(await findOrCreateGroceryGroup(ctx, dish))
    }
    await ctx.db.insert("groceryItems", {
      userId: ingredient.userId,
      name: ingredient.name,
      quantity: ingredient.quantity,
      price: ingredient.price,
      checked: ingredient.checked,
      groupIds,
      emoji: ingredient.emoji,
    })
  },
})

/* Copies the dishes that no ingredient uses */
export const copyGroceryGroups = migrations.define({
  table: "dishes",
  migrateOne: async (ctx, dish) => {
    await findOrCreateGroceryGroup(ctx, dish)
  },
})

export const runCopyGroceries = migrations.runner([
  internal.migrations.copyGroceryItems,
  internal.migrations.copyGroceryGroups,
])
