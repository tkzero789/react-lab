"use client"

/* Read and write switches for each app that an agent connection can use */

import React from "react"

import { Switch } from "@/components/ui/switch"
import { cn } from "@/lib/utils"
import { MCP_APPS, type McpApp, type McpPermissions } from "@/types/mcp"

/* Write needs read, so write on turns read on and read off turns write off */
function withAccess(
  permissions: McpPermissions,
  app: McpApp,
  kind: "read" | "write",
  isOn: boolean
): McpPermissions {
  const next = { ...permissions }
  if (kind === "write") next[app] = isOn ? "write" : "read"
  else if (isOn) next[app] = permissions[app] ?? "read"
  else delete next[app]
  return next
}

export function permissionsSummary(permissions: McpPermissions) {
  const parts = MCP_APPS.flatMap(({ key, label }) => {
    const access = permissions[key]
    if (!access) return []
    return `${label}: ${access === "write" ? "read and write" : "read"}`
  })
  return parts.length > 0 ? parts.join(" · ") : "No access"
}

export function McpPermissionsGrid({
  value,
  onChange,
  disabled,
  className,
}: {
  value: McpPermissions
  onChange: (permissions: McpPermissions) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <div
      role="group"
      aria-label="App permissions"
      className={cn(
        "grid grid-cols-[1fr_auto_auto] items-center gap-x-6 gap-y-2.5 text-sm",
        className
      )}
    >
      <span />
      <span className="text-xs text-muted-foreground">Read</span>
      <span className="text-xs text-muted-foreground">Write</span>
      {MCP_APPS.map(({ key, label }) => (
        <React.Fragment key={key}>
          <span>{label}</span>
          <Switch
            aria-label={`Read ${label}`}
            checked={value[key] !== undefined}
            onCheckedChange={(isOn) =>
              onChange(withAccess(value, key, "read", isOn))
            }
            disabled={disabled}
          />
          <Switch
            aria-label={`Add, edit, and delete in ${label}`}
            checked={value[key] === "write"}
            onCheckedChange={(isOn) =>
              onChange(withAccess(value, key, "write", isOn))
            }
            disabled={disabled}
          />
        </React.Fragment>
      ))}
    </div>
  )
}
