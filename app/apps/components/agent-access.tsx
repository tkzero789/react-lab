"use client"

/* Agent access steps of the account dialog: connected apps, developer tokens, and the setup of a new token */

import React from "react"
import { useAction, useMutation, useQuery } from "convex/react"
import { format } from "date-fns"
import {
  BotIcon,
  CheckIcon,
  CopyIcon,
  KeyRoundIcon,
  TriangleAlertIcon,
  XIcon,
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
import { MAX_MCP_TOKEN_NAME_LENGTH, MAX_MCP_TOKENS } from "@/types/mcp"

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

export function AgentAccess({
  onTokenCreated,
}: {
  onTokenCreated: (token: string) => void
}) {
  const grants = useQuery(api.mcp.oauth.listGrants)
  const revokeGrant = useMutation(api.mcp.oauth.revokeGrant)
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
    <div className="flex flex-col gap-8 pt-1 pb-4">
      <section className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Let an AI agent, such as Claude or ChatGPT, read and edit your trips.
          An agent cannot delete data.
        </p>
        <CopyField
          label="Connector URL"
          description="In your agent, add a custom connector with this URL. Then sign in and allow access."
          value={MCP_URL}
        />
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Connected apps</h3>
        {grants === undefined ? (
          <Skeleton className="h-16 w-full" />
        ) : grants.length === 0 ? (
          <p className="text-sm text-muted-foreground">No apps yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {grants.map((grant) => (
              <AccessRow
                key={grant._id}
                icon={<BotIcon />}
                name={grant.clientName}
                detail={usageText(
                  grant.createdAt,
                  grant.lastUsedAt,
                  "Connected"
                )}
                actionLabel="Disconnect"
                onAction={() =>
                  setConfirm({
                    kind: "app",
                    id: grant._id,
                    name: grant.clientName,
                  })
                }
              />
            ))}
          </ul>
        )}
      </section>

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
              access to your trips at once.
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
  createdAt: number
  lastUsedAt: number | null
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
  const [name, setName] = React.useState("")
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
        const token = await createToken({ name: name.trim() })
        setName("")
        setIsSubmitted(false)
        onCreated(token)
      } catch (error) {
        toast.error(errorMessage(error, "Could not create the token"))
      }
    })
  }

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Developer tokens</h3>
      <p className="text-xs text-muted-foreground">
        For agents and scripts that cannot sign in. A token works until you
        revoke it.
      </p>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2">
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
        <Skeleton className="h-16 w-full" />
      ) : (
        tokens.length > 0 && (
          <ul className="flex flex-col gap-2">
            {tokens.map((token) => (
              <AccessRow
                key={token._id}
                icon={<KeyRoundIcon />}
                name={token.name}
                detail={usageText(token.createdAt, token.lastUsedAt, "Created")}
                actionLabel="Revoke"
                onAction={() => onRevoke(token)}
              />
            ))}
          </ul>
        )
      )}
    </section>
  )
}

function AccessRow({
  icon,
  name,
  detail,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode
  name: string
  detail: string
  actionLabel: string
  onAction: () => void
}) {
  return (
    <li className="flex items-center gap-3 rounded-md border p-3">
      <span className="text-muted-foreground [&_svg]:size-4">{icon}</span>
      <div className="grid min-w-0 flex-1 text-sm">
        <span className="truncate font-medium">{name}</span>
        <span className="truncate text-xs text-muted-foreground">{detail}</span>
      </div>
      <Button
        variant="ghost-destructive"
        size="icon-sm"
        aria-label={`${actionLabel} ${name}`}
        title={actionLabel}
        onClick={onAction}
      >
        <XIcon />
      </Button>
    </li>
  )
}

export function NewToken({ token }: { token: string }) {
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
      toast.error(`Could not copy the ${label.toLowerCase()}`)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-start gap-1 rounded-md bg-muted p-1 pl-3">
        <code className="min-w-0 flex-1 py-1.5 font-mono text-xs break-all">
          {value}
        </code>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={isCopied ? "Copied" : `Copy ${label.toLowerCase()}`}
          onClick={copy}
        >
          {isCopied ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </div>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  )
}
