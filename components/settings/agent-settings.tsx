"use client"

/* Agents section of the settings dialog: connector URL, connected apps, developer tokens, and a new token */

import React from "react"
import { useAction, useMutation, useQuery } from "convex/react"
import { format } from "date-fns"
import {
  BotIcon,
  CheckIcon,
  CopyIcon,
  KeyRoundIcon,
  LinkIcon,
  TriangleAlertIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { toast } from "@/lib/toast"
import {
  DEFAULT_MCP_PERMISSIONS,
  MAX_MCP_TOKEN_NAME_LENGTH,
  MAX_MCP_TOKENS,
  type McpPermissions,
} from "@/types/mcp"
import { McpPermissionsGrid } from "./mcp-permissions"
import { SettingsGroup, SettingsNote, SettingsRow } from "./settings-group"

/* The site URL of the Convex deployment that this build uses, so a dev build shows the dev endpoint */
const MCP_URL = `${process.env.NEXT_PUBLIC_CONVEX_SITE_URL}/mcp`

const SERVER_NAME = "react-lab"

type Confirm =
  | { kind: "app"; id: Id<"oauthGrants">; name: string }
  | { kind: "token"; id: Id<"mcpTokens">; name: string }

function claudeCodeCommand(token: string) {
  return `claude mcp add --transport http --scope user ${SERVER_NAME} ${MCP_URL} --header "Authorization: Bearer ${token}"`
}

/* The server updates the last use at most once an hour, so a row shows the date only */
function usageText(createdAt: number, lastUsedAt: number | null, verb: string) {
  const lastUsed = lastUsedAt
    ? `Last used ${format(lastUsedAt, "MMM d, yyyy")}`
    : "Never used"
  return `${verb} ${format(createdAt, "MMM d, yyyy")} · ${lastUsed}`
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

export function AgentSettings({
  onTokenCreated,
}: {
  onTokenCreated: (token: string) => void
}) {
  const grants = useQuery(api.mcp.oauth.listGrants)
  const revokeGrant = useMutation(api.mcp.oauth.revokeGrant)
  /* The switch moves at once, and the server value replaces it when the mutation ends */
  const setGrantPermissions = useMutation(
    api.mcp.oauth.setGrantPermissions
  ).withOptimisticUpdate((store, { id, permissions }) => {
    const current = store.getQuery(api.mcp.oauth.listGrants, {})
    if (!current) return
    store.setQuery(
      api.mcp.oauth.listGrants,
      {},
      current.map((grant) =>
        grant._id === id ? { ...grant, permissions } : grant
      )
    )
  })
  const revokeToken = useMutation(api.mcp.tokens.revokeMine)
  const [confirm, setConfirm] = React.useState<Confirm | null>(null)

  async function handleConfirm(target: Confirm) {
    setConfirm(null)
    try {
      if (target.kind === "app") await revokeGrant({ id: target.id })
      else await revokeToken({ id: target.id })
    } catch (error) {
      toast.error(errorMessage(error, "Could not remove access"))
    }
  }

  return (
    <div className="flex flex-col gap-6 pt-1 pb-4">
      <SettingsGroup
        title="Connector"
        description="In your agent, add a custom connector with this URL. Then sign in and allow access."
      >
        <SettingsRow
          media={<LinkIcon />}
          title="Connector URL"
          description={<code className="font-mono break-all">{MCP_URL}</code>}
        >
          <CopyButton label="connector URL" value={MCP_URL} />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Connected apps">
        {grants === undefined ? (
          <RowSkeleton />
        ) : grants.length === 0 ? (
          <SettingsNote>No apps yet.</SettingsNote>
        ) : (
          grants.map((grant) => (
            <Connection
              key={grant._id}
              media={<BotIcon />}
              title={grant.clientName}
              description={usageText(
                grant.createdAt,
                grant.lastUsedAt,
                "Connected"
              )}
              permissions={grant.permissions}
              onPermissionsChange={(permissions) =>
                setGrantPermissions({ id: grant._id, permissions }).catch(
                  (error) =>
                    toast.error(
                      errorMessage(error, "Could not change the permissions")
                    )
                )
              }
            >
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setConfirm({
                    kind: "app",
                    id: grant._id,
                    name: grant.clientName,
                  })
                }
              >
                Disconnect
              </Button>
            </Connection>
          ))
        )}
      </SettingsGroup>

      <DeveloperTokens
        onCreated={onTokenCreated}
        onRevoke={(token) =>
          setConfirm({ kind: "token", id: token._id, name: token.name })
        }
      />

      {/* Removing access needs a clear decision, so it uses the alert dialog on all screens */}
      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogDescription>
              {confirm?.kind === "app" ? "Disconnect" : "Revoke"}{" "}
              <span className="font-medium">{confirm?.name}</span>? It loses
              access to your apps at once.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => confirm && handleConfirm(confirm)}
            >
              {confirm?.kind === "app" ? "Disconnect" : "Revoke"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

type Token = {
  _id: Id<"mcpTokens">
  name: string
  permissions: McpPermissions
  createdAt: number
  lastUsedAt: number | null
}

/* A connection row with its permission switches below it */
function Connection({
  permissions,
  onPermissionsChange,
  ...row
}: React.ComponentProps<typeof SettingsRow> & {
  permissions: McpPermissions
  onPermissionsChange: (permissions: McpPermissions) => void
}) {
  return (
    <div>
      <SettingsRow {...row} />
      <McpPermissionsGrid
        value={permissions}
        onChange={onPermissionsChange}
        className="pr-3 pb-3 pl-14"
      />
    </div>
  )
}

function DeveloperTokens({
  onCreated,
  onRevoke,
}: {
  onCreated: (token: string) => void
  onRevoke: (token: Token) => void
}) {
  const id = React.useId()
  const tokens = useQuery(api.mcp.tokens.listMine)
  const createToken = useAction(api.mcp.tokens.createMine)
  const setTokenPermissions = useMutation(
    api.mcp.tokens.setPermissionsMine
  ).withOptimisticUpdate((store, { id, permissions }) => {
    const current = store.getQuery(api.mcp.tokens.listMine, {})
    if (!current) return
    store.setQuery(
      api.mcp.tokens.listMine,
      {},
      current.map((token) =>
        token._id === id ? { ...token, permissions } : token
      )
    )
  })
  const [name, setName] = React.useState("")
  const [permissions, setPermissions] = React.useState<McpPermissions>(
    DEFAULT_MCP_PERMISSIONS
  )
  const [isSubmitted, setIsSubmitted] = React.useState(false)
  const [isPending, startTransition] = React.useTransition()

  const isFull = (tokens?.length ?? 0) >= MAX_MCP_TOKENS
  const isNameInvalid = isSubmitted && !name.trim()

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitted(true)
    if (!name.trim()) return
    startTransition(async () => {
      try {
        const token = await createToken({ name: name.trim(), permissions })
        setName("")
        setPermissions(DEFAULT_MCP_PERMISSIONS)
        setIsSubmitted(false)
        onCreated(token)
      } catch (error) {
        toast.error(errorMessage(error, "Could not create the token"))
      }
    })
  }

  return (
    <SettingsGroup
      title="Developer tokens"
      description="For agents and scripts that cannot sign in. A token works until you revoke it."
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-2 p-3"
      >
        <label htmlFor={`${id}-name`} className="sr-only">
          Token name
        </label>
        <div className="flex gap-2">
          <Input
            id={`${id}-name`}
            placeholder="Token name, e.g. CI script"
            maxLength={MAX_MCP_TOKEN_NAME_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={isNameInvalid}
            disabled={isFull}
          />
          <Button
            type="submit"
            variant="outline"
            disabled={isPending || isFull}
          >
            {isPending && <Spinner />}
            Create
          </Button>
        </div>
        <McpPermissionsGrid
          value={permissions}
          onChange={setPermissions}
          disabled={isFull}
          className="pt-1"
        />
        {isNameInvalid && (
          <p className="text-xs text-destructive">Give the token a name.</p>
        )}
        {isFull && (
          <p className="text-xs text-muted-foreground">
            You can have up to {MAX_MCP_TOKENS} tokens. Revoke one to create a
            new one.
          </p>
        )}
      </form>

      {tokens === undefined ? (
        <RowSkeleton />
      ) : (
        tokens.map((token) => (
          <Connection
            key={token._id}
            media={<KeyRoundIcon />}
            title={token.name}
            description={usageText(
              token.createdAt,
              token.lastUsedAt,
              "Created"
            )}
            permissions={token.permissions}
            onPermissionsChange={(permissions) =>
              setTokenPermissions({ id: token._id, permissions }).catch(
                (error) =>
                  toast.error(
                    errorMessage(error, "Could not change the permissions")
                  )
              )
            }
          >
            <Button variant="outline" size="sm" onClick={() => onRevoke(token)}>
              Revoke
            </Button>
          </Connection>
        ))
      )}
    </SettingsGroup>
  )
}

function RowSkeleton() {
  return (
    <div className="flex items-center gap-3 p-3">
      <Skeleton className="size-8 shrink-0" />
      <div className="grid flex-1 gap-1.5">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-3 w-48" />
      </div>
    </div>
  )
}

export function NewToken({
  token,
  onDone,
}: {
  token: string
  onDone: () => void
}) {
  return (
    <div className="flex flex-col gap-6 pt-1 pb-4">
      <Alert>
        <TriangleAlertIcon />
        <AlertTitle>Copy the token now</AlertTitle>
        <AlertDescription>
          The server keeps only a hash, so you cannot see the token again.
        </AlertDescription>
      </Alert>
      <CopyField
        label="Claude Code"
        description="Run this command in a terminal to connect Claude Code."
        value={claudeCodeCommand(token)}
      />
      <CopyField label="Token" value={token} />
      <CopyField
        label="Endpoint"
        description="For other MCP clients. Send the token in the header Authorization: Bearer <token>."
        value={MCP_URL}
      />
      <Button onClick={onDone} className="self-end">
        Done
      </Button>
    </div>
  )
}

function CopyField({
  label,
  description,
  value,
}: {
  label: string
  description?: string
  value: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-start gap-1 rounded-md bg-muted p-1 pl-3">
        <code className="min-w-0 flex-1 py-1.5 font-mono text-xs break-all">
          {value}
        </code>
        <CopyButton label={label.toLowerCase()} value={value} />
      </div>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  )
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const [isCopied, setIsCopied] = React.useState(false)

  /* The check icon confirms the copy in place, so the user does not need to read a toast */
  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [isCopied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setIsCopied(true)
    } catch {
      toast.error(`Could not copy the ${label}`)
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={isCopied ? "Copied" : `Copy ${label}`}
      onClick={copy}
    >
      {isCopied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  )
}
