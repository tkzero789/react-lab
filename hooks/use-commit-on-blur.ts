"use client"

/* Draft state for an autosave text field. It commits on blur or Enter, and Escape drops the draft. */

import React from "react"

type FieldElement = HTMLInputElement | HTMLTextAreaElement

/* Return false from onCommit to drop the draft. A multiline field keeps Enter for a new line. */
export function useCommitOnBlur(
  value: string,
  onCommit: (next: string) => boolean | void,
  { multiline = false }: { multiline?: boolean } = {}
) {
  const [draft, setDraft] = React.useState(value)
  const [syncedValue, setSyncedValue] = React.useState(value)
  const skipCommit = React.useRef(false)

  /* Take the saved value when it changes, for example from the mobile app */
  if (value !== syncedValue) {
    setSyncedValue(value)
    setDraft(value)
  }

  return {
    value: draft,
    onChange: (e: React.ChangeEvent<FieldElement>) => setDraft(e.target.value),
    onBlur: () => {
      if (skipCommit.current) {
        skipCommit.current = false
        return
      }
      if (draft !== value && onCommit(draft) === false) setDraft(value)
    },
    onKeyDown: (e: React.KeyboardEvent<FieldElement>) => {
      if (e.key === "Enter" && !e.shiftKey && !multiline) {
        e.preventDefault()
        e.currentTarget.blur()
      }
      if (e.key === "Escape") {
        skipCommit.current = true
        setDraft(value)
        e.currentTarget.blur()
      }
    },
  }
}
