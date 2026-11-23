/* Titled groups of setting rows for the settings dialog */

import React from "react"

import { cn } from "@/lib/utils"

export function SettingsGroup({
  title,
  description,
  children,
}: {
  title?: string
  description?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2">
      {(title || description) && (
        <header className="grid gap-0.5">
          {title && <h3 className="text-sm font-medium">{title}</h3>}
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </header>
      )}
      <div className="divide-y rounded-md border">{children}</div>
    </section>
  )
}

export function SettingsRow({
  media,
  title,
  description,
  children,
  className,
}: {
  media?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  return (
    /* The text block has a minimum width, so the controls wrap below it in a narrow window */
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 p-3",
        className
      )}
    >
      {media && (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground [&_svg]:size-4">
          {media}
        </span>
      )}
      <div className="grid min-w-40 flex-1 gap-0.5">
        <span className="text-sm font-medium break-words">{title}</span>
        {description && (
          <span className="text-xs break-words text-muted-foreground">
            {description}
          </span>
        )}
      </div>
      {children && (
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      )}
    </div>
  )
}

/* A row for a message, such as an empty list, so it keeps the row padding */
export function SettingsNote({ children }: { children: React.ReactNode }) {
  return <p className="p-3 text-sm text-muted-foreground">{children}</p>
}
