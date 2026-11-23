"use client"

/* Consent card: sign in, choose the app permissions, then allow or deny an agent access */

import React from "react"
import {
  Authenticated,
  AuthLoading,
  Unauthenticated,
  useAction,
  useMutation,
  useQuery,
} from "convex/react"
import { BotIcon } from "lucide-react"
import GoogleIcon from "@/components/icons/google-icon"
import { McpPermissionsGrid } from "@/components/settings/mcp-permissions"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { api } from "@/convex/_generated/api"
import { useGoogleSignIn } from "@/hooks/use-auth-actions"
import { authClient } from "@/lib/auth-client"
import { toast } from "@/lib/toast"
import type { McpPermissions } from "@/types/mcp"

type Request = { clientName: string; redirectHost: string }

export default function ConsentScreen({
  requestKey,
}: {
  requestKey: string | null
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="flex w-full max-w-sm flex-col gap-6 rounded-md border bg-card p-6">
        {requestKey ? <Consent requestKey={requestKey} /> : <Expired />}
      </div>
    </main>
  )
}

function Consent({ requestKey }: { requestKey: string }) {
  const request = useQuery(api.mcp.oauth.getRequest, { requestKey })
  /* The request turns null when the user decides, so the leaving state must outlive it */
  const [leavingTo, setLeavingTo] = React.useState<string | null>(null)
  /* Null until the user changes a switch, so the form shows the value from the server first */
  const [chosen, setChosen] = React.useState<McpPermissions | null>(null)

  if (leavingTo) {
    return (
      <div className="flex items-center gap-3 text-sm">
        <Spinner />
        Returning to {leavingTo}…
      </div>
    )
  }
  if (request === undefined) return <Skeleton className="h-48 w-full" />
  if (request === null) return <Expired />

  const permissions = chosen ?? request.permissions

  function leave(url: string) {
    setLeavingTo(request?.clientName ?? "the app")
    window.location.assign(url)
  }

  return (
    <>
      <header className="flex flex-col gap-3">
        <div className="flex size-10 items-center justify-center rounded-md bg-muted">
          <BotIcon className="size-5" />
        </div>
        <h1 className="text-lg font-medium">Connect {request.clientName}</h1>
        <p className="text-sm text-muted-foreground">
          {request.clientName} wants to access your React Lab apps. Choose what
          it can do. Write lets it add, edit, and delete.
        </p>
      </header>

      <McpPermissionsGrid
        value={permissions}
        onChange={setChosen}
        className="rounded-md border p-3"
      />

      <AuthLoading>
        <Skeleton className="h-8 w-full" />
      </AuthLoading>
      <Unauthenticated>
        <SignIn />
      </Unauthenticated>
      <Authenticated>
        <Decision
          requestKey={requestKey}
          request={request}
          permissions={permissions}
          onLeave={leave}
        />
      </Authenticated>
    </>
  )
}

function SignIn() {
  const { isSigningIn, signIn } = useGoogleSignIn()
  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" onClick={signIn} disabled={isSigningIn}>
        {isSigningIn ? <Spinner /> : <GoogleIcon />}
        Sign in with Google to continue
      </Button>
    </div>
  )
}

function Decision({
  requestKey,
  request,
  permissions,
  onLeave,
}: {
  requestKey: string
  request: Request
  permissions: McpPermissions
  onLeave: (url: string) => void
}) {
  const { data: session } = authClient.useSession()
  const approve = useAction(api.mcp.oauth.approve)
  const deny = useMutation(api.mcp.oauth.deny)
  const [isPending, startTransition] = React.useTransition()

  function decide(run: () => Promise<string>) {
    startTransition(async () => {
      try {
        onLeave(await run())
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not connect the app"
        )
      }
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-muted-foreground">
        {session?.user && (
          <>
            Signed in as{" "}
            <span className="text-foreground">{session.user.email}</span>.{" "}
          </>
        )}
        After you decide, you return to {request.redirectHost}. You can change
        the permissions or disconnect the app at any time in Settings, Agents.
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="flex-1"
          disabled={isPending}
          onClick={() => decide(() => deny({ requestKey }))}
        >
          Deny
        </Button>
        <Button
          className="flex-1"
          disabled={isPending || Object.keys(permissions).length === 0}
          onClick={() => decide(() => approve({ requestKey, permissions }))}
        >
          {isPending && <Spinner />}
          Allow
        </Button>
      </div>
    </div>
  )
}

function Expired() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-lg font-medium">This link expired</h1>
      <p className="text-sm text-muted-foreground">
        The link works once and for a few minutes. Start the connection again
        from your app.
      </p>
    </div>
  )
}
