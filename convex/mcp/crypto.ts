/* Random secrets and hashes for MCP tokens, OAuth codes, and PKCE */

async function sha256(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  )
  return new Uint8Array(digest)
}

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}

/* The database stores only this hash, so a database leak does not leak access */
export async function hashSecret(secret: string) {
  return Array.from(await sha256(secret), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

/* PKCE S256: the client sends this value of its verifier in the authorize request */
export async function pkceChallenge(verifier: string) {
  return base64Url(await sha256(verifier))
}

/* Call only from an action, because a query or a mutation gets seeded randomness that is not safe for a secret. The prefix lets secret scanners recognize a leaked value. */
export function randomSecret(prefix: string) {
  return prefix + base64Url(crypto.getRandomValues(new Uint8Array(32)))
}
