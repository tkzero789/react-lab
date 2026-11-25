/* Emoji check that the todo lists and the trip links share */

/* Build the regex at runtime because the web tsconfig target does not allow the v flag */
const SINGLE_EMOJI = new RegExp("^\\p{RGI_Emoji}$", "v")

const VARIATION_SELECTOR = "️"

/* Return the RGI form of one emoji, or null. Pickers add U+FE0F to an emoji such as ☕, and agents often drop it from an emoji such as 🌶️. RGI accepts only one of the two forms. */
export function toEmoji(value: string) {
  const bare = value.replaceAll(VARIATION_SELECTOR, "")
  return (
    [value, bare, bare + VARIATION_SELECTOR].find((form) =>
      SINGLE_EMOJI.test(form)
    ) ?? null
  )
}
