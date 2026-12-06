/* Cards, bank accounts, cash, and wallets that finance transactions move money through */

import { ConvexError, v, type Infer, type ObjectType } from "convex/values"
import type { Doc, Id } from "./_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server"
import { accountKindInput, debitCardInput } from "./schema"
import { getCurrentUserId } from "./users"
import {
  canFundWallet,
  getIssuersForKind,
  hasDebitCards,
  hasLast4,
  hasNetwork,
  isPaymentNetwork,
  LAST4_PATTERN,
  MAX_ACCOUNTS,
  MAX_DEBIT_CARDS,
  MAX_NAME_LENGTH,
} from "../types/finance"

export const accountFields = {
  name: v.string(),
  kind: accountKindInput,
  last4: v.optional(v.string()),
  /* Null removes the value. Leave it out to keep the stored value, so that a client without the field does not clear it. */
  issuer: v.optional(v.union(v.string(), v.null())),
  network: v.optional(v.union(v.string(), v.null())),
  debitCards: v.optional(v.union(v.array(debitCardInput), v.null())),
  fundingAccountId: v.optional(v.union(v.id("accounts"), v.null())),
}

type AccountArgs = ObjectType<typeof accountFields>
type DebitCard = Infer<typeof debitCardInput>

export async function getOwnAccount(
  ctx: QueryCtx,
  userId: Id<"users">,
  id: Id<"accounts">
) {
  const account = await ctx.db.get(id)
  if (!account || account.userId !== userId) {
    throw new ConvexError("Account not found")
  }
  return account
}

/* A sent value that does not fit is an error. A stored value that no longer fits the kind is dropped. */
function resolveOption<T extends string>(
  sent: T | null | undefined,
  stored: T | undefined,
  isAllowed: (value: T) => boolean,
  error: (value: T) => string
) {
  if (sent === null) return undefined
  if (sent !== undefined) {
    if (!isAllowed(sent)) throw new ConvexError(error(sent))
    return sent
  }
  return stored !== undefined && isAllowed(stored) ? stored : undefined
}

/* An empty list is stored as no list. Stored cards drop when the account is no longer a bank account. */
function cleanDebitCards(
  kind: string,
  sent: DebitCard[] | null | undefined,
  stored: DebitCard[] | undefined
) {
  if (sent === undefined) return hasDebitCards(kind) ? stored : undefined
  if (sent === null || sent.length === 0) return undefined
  if (!hasDebitCards(kind)) {
    throw new ConvexError("Only a bank account can have debit cards")
  }
  if (sent.length > MAX_DEBIT_CARDS) {
    throw new ConvexError(
      `A bank account can have up to ${MAX_DEBIT_CARDS} debit cards`
    )
  }
  const cards = sent.map(({ last4, network }) => {
    const digits = last4.trim()
    if (!LAST4_PATTERN.test(digits)) {
      throw new ConvexError(
        "A debit card needs the last 4 digits of its number"
      )
    }
    if (network !== undefined && !isPaymentNetwork(network)) {
      throw new ConvexError(`Network ${network} is not a card network`)
    }
    return { last4: digits, ...(network && { network }) }
  })
  if (new Set(cards.map((card) => card.last4)).size < cards.length) {
    throw new ConvexError("Two debit cards have the same last 4 digits")
  }
  return cards
}

function cleanAccount(
  args: AccountArgs,
  current: Doc<"accounts"> | undefined,
  otherAccounts: Doc<"accounts">[]
) {
  const name = args.name.trim()
  if (!name || name.length > MAX_NAME_LENGTH) {
    throw new ConvexError(
      `Account name must be 1 to ${MAX_NAME_LENGTH} characters`
    )
  }
  const last4 = hasLast4(args.kind) ? args.last4?.trim() : undefined
  if (hasLast4(args.kind) && !(last4 && LAST4_PATTERN.test(last4))) {
    throw new ConvexError(
      "A card or bank account needs the last 4 digits of its number"
    )
  }
  /* Two cards can share a name, such as two Visa cards, so the last 4 digits are part of the key */
  const isTaken = otherAccounts.some(
    (a) => a.name.toLowerCase() === name.toLowerCase() && a.last4 === last4
  )
  if (isTaken) {
    throw new ConvexError(`You already have an account named ${name}`)
  }

  const { kind } = args
  const issuer = resolveOption(
    args.issuer,
    current?.issuer,
    (value) => (getIssuersForKind(kind) as readonly string[]).includes(value),
    (value) => `Issuer ${value} does not fit a ${kind} account`
  )
  const network = resolveOption(
    args.network,
    current?.network,
    (value) => hasNetwork(kind) && isPaymentNetwork(value),
    (value) => `Network ${value} does not fit a ${kind} account`
  )
  /* otherAccounts holds only accounts of this user, so a match also checks the owner */
  const fundingAccountId = resolveOption(
    args.fundingAccountId,
    current?.fundingAccountId,
    (id) =>
      kind === "wallet" &&
      otherAccounts.some((a) => a._id === id && canFundWallet(a.kind)),
    () => "A wallet can only charge another card or bank account"
  )
  const debitCards = cleanDebitCards(kind, args.debitCards, current?.debitCards)
  return { name, kind, last4, issuer, network, debitCards, fundingAccountId }
}

export async function listAccounts(ctx: QueryCtx, userId: Id<"users">) {
  return await ctx.db
    .query("accounts")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect()
}

export async function createAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
  args: AccountArgs
) {
  const accounts = await listAccounts(ctx, userId)
  if (accounts.length >= MAX_ACCOUNTS) {
    throw new ConvexError(`You can have up to ${MAX_ACCOUNTS} accounts`)
  }
  return await ctx.db.insert("accounts", {
    ...cleanAccount(args, undefined, accounts),
    userId,
  })
}

export async function updateAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"accounts">,
  args: AccountArgs
) {
  const current = await getOwnAccount(ctx, userId, id)
  const otherAccounts = (await listAccounts(ctx, userId)).filter(
    (a) => a._id !== id
  )
  await ctx.db.patch(id, cleanAccount(args, current, otherAccounts))
  if (!canFundWallet(args.kind)) {
    await unlinkWallets(ctx, otherAccounts, id)
  }
}

/* Wallets keep no link to an account that cannot fund them */
async function unlinkWallets(
  ctx: MutationCtx,
  accounts: Doc<"accounts">[],
  fundingAccountId: Id<"accounts">
) {
  for (const wallet of accounts) {
    if (wallet.fundingAccountId === fundingAccountId) {
      await ctx.db.patch(wallet._id, { fundingAccountId: undefined })
    }
  }
}

/* The transactions stay. They point to moveTo, or to no account without it. */
export async function deleteAccount(
  ctx: MutationCtx,
  userId: Id<"users">,
  id: Id<"accounts">,
  moveTo?: Id<"accounts">
) {
  await getOwnAccount(ctx, userId, id)
  if (moveTo) {
    if (moveTo === id) {
      throw new ConvexError("Move the transactions to a different account")
    }
    await getOwnAccount(ctx, userId, moveTo)
  }

  const fromRows = await ctx.db
    .query("transactions")
    .withIndex("by_account", (q) => q.eq("accountId", id))
    .collect()
  for (const row of fromRows) {
    /* A transfer cannot go to the account that sends it */
    const accountId =
      row.type === "transfer" && row.toAccountId === moveTo ? undefined : moveTo
    await ctx.db.patch(row._id, { accountId })
  }

  const toRows = await ctx.db
    .query("transactions")
    .withIndex("by_to_account", (q) => q.eq("toAccountId", id))
    .collect()
  for (const row of toRows) {
    const toAccountId = row.accountId === moveTo ? undefined : moveTo
    await ctx.db.patch(row._id, { toAccountId })
  }
  await unlinkWallets(ctx, await listAccounts(ctx, userId), id)
  await ctx.db.delete(id)
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return []
    return await listAccounts(ctx, userId)
  },
})

/* Counts every month, because a delete changes the transactions of all months */
export const transactionCount = query({
  args: { id: v.id("accounts") },
  handler: async (ctx, { id }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) return 0
    await getOwnAccount(ctx, userId, id)

    const [fromRows, toRows] = await Promise.all([
      ctx.db
        .query("transactions")
        .withIndex("by_account", (q) => q.eq("accountId", id))
        .collect(),
      ctx.db
        .query("transactions")
        .withIndex("by_to_account", (q) => q.eq("toAccountId", id))
        .collect(),
    ])
    return fromRows.length + toRows.length
  },
})

export const create = mutation({
  args: accountFields,
  handler: async (ctx, args) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    return await createAccount(ctx, userId, args)
  },
})

export const update = mutation({
  args: { id: v.id("accounts"), ...accountFields },
  handler: async (ctx, { id, ...args }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    await updateAccount(ctx, userId, id, args)
  },
})

export const remove = mutation({
  args: {
    id: v.id("accounts"),
    /* Omit to leave the transactions without an account */
    moveTo: v.optional(v.id("accounts")),
  },
  handler: async (ctx, { id, moveTo }) => {
    const userId = await getCurrentUserId(ctx)
    if (!userId) throw new ConvexError("Not authenticated")
    await deleteAccount(ctx, userId, id, moveTo)
  },
})
