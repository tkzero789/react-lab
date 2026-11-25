/* Web link helpers that the apps and the shared components use */

/* Most people paste a link without the scheme. Return null for text that is not a web link. */
export function normalizeUrl(text: string) {
  const value = text.trim()
  if (!value) return null
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(value)
    ? value
    : `https://${value}`
  try {
    const url = new URL(withScheme)
    if (url.protocol !== "http:" && url.protocol !== "https:") return null
    /* Chrome does not reject a host with spaces, such as a pasted address. The Convex runtime does. */
    if (!/^[a-z\d-]+(\.[a-z\d-]+)+$/.test(url.hostname)) return null
    return url.href
  } catch {
    return null
  }
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "")
  } catch {
    return url
  }
}
