"use client"

/* Inline name field for a new trip or a new stop. Enter saves. Escape or an empty blur cancels. */

import React from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { MAX_NAME_LENGTH } from "@/types/trip"

type Props = {
  label: string
  placeholder: string
  onSubmit: (name: string) => void
  onClose: () => void
  /* Clear the field after Enter instead of closing it, so the user can add the next item */
  keepOpen?: boolean
  className?: string
}

export default function NameInput({
  label,
  placeholder,
  onSubmit,
  onClose,
  keepOpen = false,
  className,
}: Props) {
  const [value, setValue] = React.useState("")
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
      value={value}
      maxLength={MAX_NAME_LENGTH}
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
