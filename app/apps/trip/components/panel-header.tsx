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
  deleteLabel: string
  onDelete: () => void
  onClose: () => void
}

export default function PanelHeader({
  title,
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
        <IconButton label={deleteLabel} onClick={onDelete}>
          <Trash2Icon />
        </IconButton>
        <IconButton label="Close" onClick={onClose}>
          <XIcon />
        </IconButton>
      </div>
    </div>
  )
}

function IconButton({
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
