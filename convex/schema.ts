import { defineSchema, defineTable } from "convex/server"
import { v } from "convex/values"
import type { McpApp } from "../types/mcp"

export const coordinatesInput = v.object({
  latitude: v.number(),
  longitude: v.number(),
})

export const linkInput = v.object({
  url: v.string(),
  label: v.optional(v.string()),
  /* Without an emoji, the client shows an icon for the kind of site */
  emoji: v.optional(v.string()),
})

/* A finance link has no emoji. The label is an empty string when the user does not enter one. */
export const transactionLinkInput = v.object({
  url: v.string(),
  label: v.string(),
})

export const accountKindInput = v.union(
  v.literal("credit"),
  v.literal("debit"),
  v.literal("bank"),
  v.literal("cash"),
  /* A digital wallet, such as PayPal */
  v.literal("wallet")
)

/* A debit card is not an account. Its transactions use the bank account that it draws from. */
export const debitCardInput = v.object({
  last4: v.string(),
  network: v.optional(v.string()),
})

const transactionFields = {
  amountCents: v.number(),
  date: v.string(),
  /* The shop or payer only, such as "Amazon.com". Order details go in the note, so a merchant groups well. */
  merchant: v.optional(v.string()),
  note: v.optional(v.string()),
  /* Optional because transactions from before this field have no value */
  links: v.optional(v.array(transactionLinkInput)),
  /* The account that pays, gets the money, or sends a transfer. Without it, the account is not known. */
  accountId: v.optional(v.id("accounts")),
}

export const expenseInput = v.object({
  ...transactionFields,
  type: v.literal("expense"),
  budgetId: v.optional(v.id("budgets")),
})

/* Money back for an expense. It subtracts from the spend of its budget. */
export const refundInput = v.object({
  ...transactionFields,
  type: v.literal("refund"),
  budgetId: v.optional(v.id("budgets")),
})

export const incomeInput = v.object({
  ...transactionFields,
  type: v.literal("income"),
})

/* Money between two accounts of the user, such as a card payment. It is not spend or income. */
export const transferInput = v.object({
  ...transactionFields,
  type: v.literal("transfer"),
  /* Optional, so a delete of the account keeps the transfer */
  toAccountId: v.optional(v.id("accounts")),
})

/* A file in Convex storage, or a link to a file that another site hosts */
export const fileSourceInput = v.union(
  v.object({ kind: v.literal("upload"), storageId: v.id("_storage") }),
  v.object({
    kind: v.literal("link"),
    url: v.string(),
    /* The client detects the type when the user adds the link. The server cannot check it. */
    contentType: v.optional(v.string()),
  })
)

/* The stored fields that the edit form does not send */
const storedTransactionFields = {
  userId: v.id("users"),
  /* An ID from the source, such as a Gmail message ID. An import skips an ID that it added before. */
  externalId: v.optional(v.string()),
  /* Legacy links can have no label or an emoji. The backfillTransactionLinks migration changes them. */
  links: v.optional(v.array(linkInput)),
  /* Receipts and other files. Each change saves at once through setAttachments. */
  attachments: v.optional(v.array(fileSourceInput)),
}

export const transportInput = v.union(
  v.literal("walk"),
  v.literal("motorbike"),
  v.literal("car"),
  v.literal("bus"),
  v.literal("train"),
  v.literal("boat"),
  v.literal("plane")
)

/* How the traveler gets to the trip or home from it */
export const tripLegInput = v.object({
  transport: v.optional(transportInput),
  /* The date and time are separate, because the user often knows the day before the time. Both are local to the place of the leg end. */
  date: v.optional(v.string()),
  /* HH:mm in 24-hour time */
  time: v.optional(v.string()),
  links: v.array(linkInput),
})

const mcpAccessInput = v.union(v.literal("read"), v.literal("write"))

/* One optional field for each app in MCP_APPS. A missing app has no access. */
export const mcpPermissionsInput = v.object({
  trips: v.optional(mcpAccessInput),
  finance: v.optional(mcpAccessInput),
} satisfies Record<McpApp, unknown>)

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.optional(v.string()),
    name: v.string(),
    email: v.string(),
    createdAt: v.number(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  /* Bearer tokens that let an AI agent call the MCP endpoint as a user */
  mcpTokens: defineTable({
    userId: v.id("users"),
    name: v.string(),
    /* SHA-256 of the token as hex. The server does not store the token, so a database leak does not leak access. */
    tokenHash: v.string(),
    permissions: mcpPermissionsInput,
    lastUsedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
  })
    .index("by_hash", ["tokenHash"])
    .index("by_user", ["userId"]),

  /* Apps that registered themselves for OAuth, such as Claude or ChatGPT. The name comes from the app, so the server cannot trust it. */
  oauthClients: defineTable({
    clientId: v.string(),
    name: v.string(),
    redirectUris: v.array(v.string()),
    authMethod: v.union(
      v.literal("none"),
      v.literal("client_secret_basic"),
      v.literal("client_secret_post")
    ),
    secretHash: v.optional(v.string()),
  }).index("by_client_id", ["clientId"]),
  /* An authorize request that waits for consent. After the user allows it, it holds the single-use code. */
  oauthRequests: defineTable({
    requestKey: v.string(),
    clientId: v.id("oauthClients"),
    redirectUri: v.string(),
    state: v.optional(v.string()),
    codeChallenge: v.string(),
    scope: v.string(),
    expiresAt: v.number(),
    userId: v.optional(v.id("users")),
    codeHash: v.optional(v.string()),
    /* What the user allowed on the consent screen. The grant gets it when the client exchanges the code. */
    permissions: v.optional(mcpPermissionsInput),
  })
    .index("by_key", ["requestKey"])
    .index("by_code_hash", ["codeHash"])
    .index("by_expires", ["expiresAt"]),
  /* One connected app for one user. A revoked grant stops all of its tokens. */
  oauthGrants: defineTable({
    userId: v.id("users"),
    clientId: v.id("oauthClients"),
    clientName: v.string(),
    scope: v.string(),
    /* The server reads it on each request, so a change applies without a new sign-in */
    permissions: mcpPermissionsInput,
    lastUsedAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_client", ["userId", "clientId"])
    .index("by_client", ["clientId"]),
  oauthTokens: defineTable({
    grantId: v.id("oauthGrants"),
    kind: v.union(v.literal("access"), v.literal("refresh")),
    tokenHash: v.string(),
    expiresAt: v.number(),
    /* A used refresh token stays until it expires, so a second use shows a stolen token */
    usedAt: v.optional(v.number()),
  })
    .index("by_hash", ["tokenHash"])
    .index("by_grant", ["grantId"])
    .index("by_expires", ["expiresAt"]),

  // File
  files: defineTable({
    body: v.string(),
    author: v.string(),
    format: v.string(),
  }),

  // Todo
  todos: defineTable({
    userId: v.id("users"),
    status: v.union(v.literal("todo"), v.literal("completed")),
    text: v.string(),
    note: v.optional(v.string()),
    date: v.number(),
    location: v.string(),
    /* The map pin for the location. Typed text has no pin. */
    coordinates: v.optional(coordinatesInput),
    /* Storage IDs for an old mobile build. The server keeps them the same as the uploads in attachments. */
    image: v.array(v.string()),
    /* Optional until the backfill migration runs. Read it with todoSources. */
    attachments: v.optional(v.array(fileSourceInput)),
    listId: v.optional(v.id("todoLists")),
  })
    .index("by_user", ["userId"])
    .index("by_list", ["listId"]),
  todoLists: defineTable({
    userId: v.id("users"),
    name: v.string(),
    emoji: v.string(),
  }).index("by_user", ["userId"]),

  // Grocery
  groceryGroups: defineTable({
    userId: v.id("users"),
    name: v.string(),
  }).index("by_user", ["userId"]),
  groceryItems: defineTable({
    userId: v.id("users"),
    name: v.string(),
    quantity: v.string(),
    price: v.number(),
    checked: v.boolean(),
    groupIds: v.array(v.id("groceryGroups")),
    emoji: v.optional(v.string()),
  }).index("by_user", ["userId"]),
  /* Legacy grocery tables. Remove them after runCopyGroceries runs on prod. */
  dishes: defineTable({
    userId: v.id("users"),
    name: v.string(),
  }).index("by_user", ["userId"]),
  ingredients: defineTable({
    userId: v.id("users"),
    name: v.string(),
    quantity: v.string(),
    price: v.number(),
    checked: v.boolean(),
    dishIds: v.array(v.id("dishes")),
    emoji: v.optional(v.string()),
  }).index("by_user", ["userId"]),

  // Workout
  exercises: defineTable({
    userId: v.id("users"),
    name: v.string(),
    muscleGroups: v.array(v.string()),
    personalBest: v.number(),
    thumbnail: v.optional(v.id("_storage")),
  }).index("by_user", ["userId"]),

  workoutLogs: defineTable({
    userId: v.id("users"),
    date: v.string(),
    exerciseId: v.id("exercises"),
    sets: v.array(
      v.object({
        reps: v.number(),
        weight: v.number(),
      })
    ),
  })
    .index("by_user_and_date", ["userId", "date"])
    .index("by_exercise", ["exerciseId"]),

  budgets: defineTable({
    userId: v.id("users"),
    name: v.string(),
    monthlyLimitCents: v.optional(v.number()),
    /* Strings, not literal unions, so that a removed option does not make old documents invalid. The writes check the lists in types. */
    icon: v.optional(v.string()),
    color: v.optional(v.string()),
  }).index("by_user", ["userId"]),
  /* A card, bank account, or cash that money moves through */
  accounts: defineTable({
    userId: v.id("users"),
    name: v.string(),
    kind: accountKindInput,
    /* A string, because a number drops the leading zero of "0412" */
    last4: v.optional(v.string()),
    /* Strings, not literal unions, so that a removed option does not make old documents invalid. The writes check the lists in types. */
    issuer: v.optional(v.string()),
    network: v.optional(v.string()),
    /* Only a bank account has debit cards. The user adds them so that a card number is easy to look up. */
    debitCards: v.optional(v.array(debitCardInput)),
    /* The card or bank account that a wallet charges. The user sets it. The app does not check it with the provider. */
    fundingAccountId: v.optional(v.id("accounts")),
  }).index("by_user", ["userId"]),

  trips: defineTable({
    userId: v.id("users"),
    name: v.string(),
    note: v.optional(v.string()),
    links: v.array(linkInput),
    /* Optional because trips from before this field have no value */
    food: v.optional(v.array(linkInput)),
    arrival: v.optional(tripLegInput),
    departure: v.optional(tripLegInput),
    /* Markdown that the user pastes from an LLM. A text field is enough, because a summary is small and the user edits it. */
    summary: v.optional(v.string()),
    /* Anyone with this token can view the trip. A token, not a flag, because a new token revokes a leaked link and the trip ID is not secret. */
    shareToken: v.optional(v.string()),
  })
    .index("by_user", ["userId"])
    .index("by_share_token", ["shareToken"]),
  /* The trip dates come from its days, so the trip stores no date range */
  tripDays: defineTable({
    userId: v.id("users"),
    tripId: v.id("trips"),
    /* A local date as YYYY-MM-DD. A trip date has no time zone. */
    date: v.string(),
    note: v.optional(v.string()),
    links: v.array(linkInput),
    /* Planned spend in whole VND. The actual spend is the sum of the stop costs. */
    budget: v.optional(v.number()),
  }).index("by_trip_and_date", ["tripId", "date"]),
  tripStops: defineTable({
    userId: v.id("users"),
    tripId: v.id("trips"),
    dayId: v.id("tripDays"),
    /* Position in the day. The values only need to sort, not to be consecutive. */
    order: v.number(),
    name: v.string(),
    location: v.string(),
    coordinates: v.optional(coordinatesInput),
    /* The pin only places the stop on the trip map. This link opens the exact place in Google Maps for directions. */
    mapsUrl: v.optional(v.string()),
    /* How the traveler gets here from the previous stop */
    transport: v.optional(transportInput),
    /* Whole VND */
    cost: v.optional(v.number()),
    note: v.optional(v.string()),
    links: v.array(linkInput),
    /* Optional because stops from before this field have no value */
    attachments: v.optional(v.array(fileSourceInput)),
    thumbnail: v.optional(fileSourceInput),
  })
    .index("by_day_and_order", ["dayId", "order"])
    .index("by_trip", ["tripId"]),
  /* A stay is not a stop, so it has no visit order */
  tripStays: defineTable({
    userId: v.id("users"),
    tripId: v.id("trips"),
    name: v.string(),
    location: v.optional(v.string()),
    /* The map pin for the location. Typed text has no pin. */
    coordinates: v.optional(coordinatesInput),
    note: v.optional(v.string()),
    links: v.array(linkInput),
    /* Without dayIds, the stay covers every day, also the days that the user adds later */
    dayIds: v.optional(v.array(v.id("tripDays"))),
  }).index("by_trip", ["tripId"]),

  /* A storage box or a suitcase, with the items in it */
  boxes: defineTable({
    userId: v.id("users"),
    name: v.string(),
    picture: v.optional(fileSourceInput),
  }).index("by_user", ["userId"]),
  /* Tags belong to the user, so an item keeps its tags when it moves to another box */
  boxTags: defineTable({
    userId: v.id("users"),
    name: v.string(),
    /* Legacy field. The mergeBoxTags migration clears it. */
    boxId: v.optional(v.id("boxes")),
  }).index("by_user", ["userId"]),
  /* An item without a box shows in the Unboxed list until the user packs it */
  boxItems: defineTable({
    userId: v.id("users"),
    boxId: v.optional(v.id("boxes")),
    name: v.string(),
    picture: v.optional(fileSourceInput),
    tagIds: v.array(v.id("boxTags")),
  }).index("by_user_and_box", ["userId", "boxId"]),

  /* The union lets only an expense or a refund have a budget, and only a transfer have a second account */
  transactions: defineTable(
    v.union(
      expenseInput.extend({
        ...storedTransactionFields,
        /* Legacy field. The backfillTransactionAccounts migration moves it to accountId. */
        paymentMethod: v.optional(
          v.union(v.literal("credit"), v.literal("debit"), v.literal("cash"))
        ),
      }),
      refundInput.extend(storedTransactionFields),
      incomeInput.extend(storedTransactionFields),
      transferInput.extend(storedTransactionFields)
    )
  )
    .index("by_user_and_date", ["userId", "date"])
    .index("by_user_and_external_id", ["userId", "externalId"])
    .index("by_budget", ["budgetId"])
    .index("by_account", ["accountId"])
    .index("by_to_account", ["toAccountId"]),
})
