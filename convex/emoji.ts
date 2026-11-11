/* Emoji check that the todo lists and the trip links share */

/* Build the regex at runtime because the web tsconfig target does not allow the v flag */
const SINGLE_EMOJI = new RegExp("^\\p{RGI_Emoji}$", "v")

const VARIATION_SELECTOR = /️/g

/* Pickers add U+FE0F to an emoji with default emoji presentation, such as ☕. RGI does not include that form. */
export function isSingleEmoji(value: string) {
  return (
    SINGLE_EMOJI.test(value) ||
    SINGLE_EMOJI.test(value.replace(VARIATION_SELECTOR, ""))
  )
}
