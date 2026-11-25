/* Web link checks that the Convex functions share */

import { ConvexError, type Infer } from "convex/values"
import { toEmoji } from "./emoji"
import type { linkInput } from "./schema"
import { MAX_LINK_LABEL_LENGTH, MAX_LINKS } from "../types/links"

type Link = Infer<typeof linkInput>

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

export function cleanLinks(links: Link[], max = MAX_LINKS) {
  if (links.length > max) {
    throw new ConvexError(`You can add up to ${max} links`)
  }
  return links.map((link) => {
    const label = link.label?.trim().slice(0, MAX_LINK_LABEL_LENGTH)
    const emoji = link.emoji ? toEmoji(link.emoji) : undefined
    if (emoji === null) {
      throw new ConvexError(`“${link.emoji}” is not one emoji`)
    }
    return {
      url: cleanUrl(link.url),
      label: label || undefined,
      emoji,
    }
  })
}
