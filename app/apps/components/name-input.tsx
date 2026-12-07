"use client"

/* Inline name field for a new or renamed item, such as a trip or a box. Enter saves. Escape or an empty blur cancels. */

import React from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type Props = {
  label: string
  placeholder: string
  maxLength: number
  /* The current name when the field renames an item */
  defaultValue?: string
  onSubmit: (name: string) => void
  onClose: () => void
  /* Clear the field after Enter instead of closing it, so the user can add the next item */
  keepOpen?: boolean
  className?: string
}

export default function NameInput({
  label,
  placeholder,
  maxLength,
  defaultValue = "",
  onSubmit,
  onClose,
  keepOpen = false,
  className,
}: Props) {
  const [value, setValue] = React.useState(defaultValue)
  /* Enter can close the field, and the blur from that close must not save a second time */
  const isDone = React.useRef(false)

  function finish(save: boolean) {
    if (isDone.current) return
    const name = value.trim()
    if (save && name) onSubmit(name)
    if (save && name && keepOpen) {
      setValue("")
      return
    }
    isDone.current = true
    onClose()
  }

  return (
    <Input
      aria-label={label}
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          finish(true)
        }
        if (e.key === "Escape") {
          /* Escape must close the field, not the sheet around it */
          e.stopPropagation()
          finish(false)
        }
      }}
      className={cn("h-8", className)}
    />
  )
}
