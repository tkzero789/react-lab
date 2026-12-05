"use client"

/* Top row of a right panel with its title, a delete button, and the close button that a sheet needs */

import { Trash2Icon, XIcon } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

type Props = {
  title: string
  /* Leave out both to hide the delete button */
  deleteLabel?: string
  onDelete?: () => void
  onClose: () => void
  /* Extra buttons before Delete */
  actions?: ReactNode
}

export default function PanelHeader({
  title,
  actions,
  deleteLabel,
  onDelete,
  onClose,
}: Props) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="truncate text-sm font-medium text-muted-foreground">
        {title}
      </h2>
      <div className="flex items-center gap-1">
        {actions}
        {deleteLabel && onDelete ? (
          <IconButton label={deleteLabel} onClick={onDelete}>
            <Trash2Icon />
          </IconButton>
        ) : null}
        <IconButton label="Close" onClick={onClose}>
          <XIcon />
        </IconButton>
      </div>
    </div>
  )
}

export function IconButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            onClick={onClick}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
