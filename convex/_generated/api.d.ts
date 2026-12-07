/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as accounts from "../accounts.js";
import type * as auth from "../auth.js";
import type * as boxItems from "../boxItems.js";
import type * as boxTags from "../boxTags.js";
import type * as boxes from "../boxes.js";
import type * as budgets from "../budgets.js";
import type * as crons from "../crons.js";
import type * as emoji from "../emoji.js";
import type * as exercises from "../exercises.js";
import type * as files from "../files.js";
import type * as groceryGroups from "../groceryGroups.js";
import type * as groceryItems from "../groceryItems.js";
import type * as http from "../http.js";
import type * as mcp_cors from "../mcp/cors.js";
import type * as mcp_crypto from "../mcp/crypto.js";
import type * as mcp_finance from "../mcp/finance.js";
import type * as mcp_financeTools from "../mcp/financeTools.js";
import type * as mcp_http from "../mcp/http.js";
import type * as mcp_oauth from "../mcp/oauth.js";
import type * as mcp_oauthHttp from "../mcp/oauthHttp.js";
import type * as mcp_rateLimit from "../mcp/rateLimit.js";
import type * as mcp_shared from "../mcp/shared.js";
import type * as mcp_tokens from "../mcp/tokens.js";
import type * as mcp_tripTools from "../mcp/tripTools.js";
import type * as mcp_trips from "../mcp/trips.js";
import type * as migrations from "../migrations.js";
import type * as todoLists from "../todoLists.js";
import type * as todos from "../todos.js";
import type * as transactions from "../transactions.js";
import type * as tripDays from "../tripDays.js";
import type * as tripStays from "../tripStays.js";
import type * as tripStops from "../tripStops.js";
import type * as trips from "../trips.js";
import type * as urls from "../urls.js";
import type * as users from "../users.js";
import type * as workoutLogs from "../workoutLogs.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  accounts: typeof accounts;
  auth: typeof auth;
  boxItems: typeof boxItems;
  boxTags: typeof boxTags;
  boxes: typeof boxes;
  budgets: typeof budgets;
  crons: typeof crons;
  emoji: typeof emoji;
  exercises: typeof exercises;
  files: typeof files;
  groceryGroups: typeof groceryGroups;
  groceryItems: typeof groceryItems;
  http: typeof http;
  "mcp/cors": typeof mcp_cors;
  "mcp/crypto": typeof mcp_crypto;
  "mcp/finance": typeof mcp_finance;
  "mcp/financeTools": typeof mcp_financeTools;
  "mcp/http": typeof mcp_http;
  "mcp/oauth": typeof mcp_oauth;
  "mcp/oauthHttp": typeof mcp_oauthHttp;
  "mcp/rateLimit": typeof mcp_rateLimit;
  "mcp/shared": typeof mcp_shared;
  "mcp/tokens": typeof mcp_tokens;
  "mcp/tripTools": typeof mcp_tripTools;
  "mcp/trips": typeof mcp_trips;
  migrations: typeof migrations;
  todoLists: typeof todoLists;
  todos: typeof todos;
  transactions: typeof transactions;
  tripDays: typeof tripDays;
  tripStays: typeof tripStays;
  tripStops: typeof tripStops;
  trips: typeof trips;
  urls: typeof urls;
  users: typeof users;
  workoutLogs: typeof workoutLogs;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
};
