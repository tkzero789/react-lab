"use client"

/* Draft state for an autosave form that edits a saved item */

import React from "react"

type Options<T> = {
  /* Compares two values of one field. The default compares the JSON. */
  isEqual?: (a: T[keyof T], b: T[keyof T]) => boolean
}

function isSameJson(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b)
}

/* A field takes the new saved value when another client changes it. A field that the user edits keeps the draft. */
export function useDraft<T extends Record<string, unknown>>(
  saved: T,
  { isEqual = isSameJson }: Options<T> = {}
) {
  const [draft, setDraft] = React.useState(saved)
  const [syncedSaved, setSyncedSaved] = React.useState(saved)

  const changedKeys = (Object.keys(saved) as (keyof T)[]).filter(
    (key) => !isEqual(saved[key], syncedSaved[key])
  )
  if (changedKeys.length > 0) {
    setSyncedSaved(saved)
    const stale = changedKeys.filter((key) => !isEqual(saved[key], draft[key]))
    if (stale.length > 0) {
      setDraft((current) => {
        const next = { ...current }
        for (const key of stale) next[key] = saved[key]
        return next
      })
    }
  }

  function change(patch: Partial<T>) {
    setDraft((current) => ({ ...current, ...patch }))
  }

  function reset() {
    setDraft(saved)
  }

  return { draft, change, reset }
}

/* Props for an autosave text field. An autosave form has no submit button, so Enter does not submit it. */
export function getCommitProps(commit: () => void) {
  return {
    onBlur: commit,
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") e.currentTarget.blur()
    },
  }
}

export { isSameJson }
