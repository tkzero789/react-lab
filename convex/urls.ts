/* Web link checks that the Convex functions share */

import { ConvexError } from "convex/values"

/* Only http and https links are safe to open from the page */
export function cleanUrl(value: string) {
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    throw new ConvexError(`“${value}” is not a valid link`)
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ConvexError("A link must start with http:// or https://")
  }
  return url.href
}
