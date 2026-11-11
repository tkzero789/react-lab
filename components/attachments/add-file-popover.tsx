"use client"

/* Popover that adds a file by an upload or by a link to a hosted file */

import { PlusIcon, UploadIcon } from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import { normalizeUrl } from "@/lib/url"

type Props = {
  /* The trigger element. The children go inside it. */
  render: React.ReactElement
  children: React.ReactNode
  uploadLabel: string
  linkLabel: string
  linkPlaceholder: string
  onUpload: () => void
  /* Throw an Error to show its message under the field and keep the popover open */
  onAddLink: (url: string) => Promise<void> | void
}

export default function AddFilePopover({
  render,
  children,
  uploadLabel,
  linkLabel,
  linkPlaceholder,
  onUpload,
  onAddLink,
}: Props) {
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [open, setOpen] = React.useState(false)
  const [url, setUrl] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [isChecking, setIsChecking] = React.useState(false)

  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    /* React events bubble through the portal. Without this, a form around the trigger submits too. */
    e.stopPropagation()
    const href = normalizeUrl(url)
    if (!href) {
      setError("Enter a web link, such as example.com/photo.jpg")
      return
    }
    setIsChecking(true)
    try {
      await onAddLink(href)
      setOpen(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return
        setUrl("")
        setError(null)
      }}
    >
      <PopoverTrigger render={render}>{children}</PopoverTrigger>
      <PopoverContent align="start" initialFocus={inputRef} className="w-80">
        <Button
          variant="outline"
          onClick={() => {
            setOpen(false)
            onUpload()
          }}
        >
          <UploadIcon data-icon="inline-start" />
          {uploadLabel}
        </Button>
        <form onSubmit={submit} className="flex flex-col gap-1.5">
          <label
            htmlFor={`${id}-url`}
            className="text-xs text-muted-foreground"
          >
            {linkLabel}
          </label>
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              id={`${id}-url`}
              inputMode="url"
              placeholder={linkPlaceholder}
              value={url}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(e) => {
                setUrl(e.target.value)
                setError(null)
              }}
              className="min-w-0 flex-1"
            />
            <Button
              type="submit"
              variant="muted"
              size="icon"
              aria-label="Add link"
              disabled={!url.trim() || isChecking}
            >
              {isChecking ? <Spinner /> : <PlusIcon />}
            </Button>
          </div>
          {error ? (
            <p id={`${id}-error`} className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </form>
      </PopoverContent>
    </Popover>
  )
}
