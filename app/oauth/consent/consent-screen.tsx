"use client"

/* Consent card: sign in, then allow or deny an app access to the trips */

import React from "react"
import {
  Authenticated,
  AuthLoading,
  Unauthenticated,
  useAction,
  useMutation,
  useQuery,
} from "convex/react"
import { BotIcon, CheckIcon, XIcon } from "lucide-react"
import GoogleIcon from "@/components/icons/google-icon"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { api } from "@/convex/_generated/api"
import { useGoogleSignIn } from "@/hooks/use-auth-actions"
import { authClient } from "@/lib/auth-client"
import { toast } from "@/lib/toast"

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
          {request.clientName} wants to access your React Lab trips.
        </p>
      </header>

      <ul className="flex flex-col gap-2 text-sm">
        <Permission allowed label="Read your trips, days, stops, and stays" />
        <Permission
          allowed
          label="Add and edit trips, days, stops, and stays"
        />
        <Permission allowed={false} label="Cannot delete anything" />
      </ul>

      <AuthLoading>
        <Skeleton className="h-8 w-full" />
      </AuthLoading>
      <Unauthenticated>
        <SignIn />
      </Unauthenticated>
      <Authenticated>
        <Decision requestKey={requestKey} request={request} onLeave={leave} />
      </Authenticated>
    </>
  )
}

function Permission({ allowed, label }: { allowed: boolean; label: string }) {
  const Icon = allowed ? CheckIcon : XIcon
  return (
    <li className="flex items-start gap-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className={allowed ? undefined : "text-muted-foreground"}>
        {label}
      </span>
    </li>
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
  onLeave,
}: {
  requestKey: string
  request: Request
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
        After you decide, you return to {request.redirectHost}. You can
        disconnect the app at any time in Account, Agent access.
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
          disabled={isPending}
          onClick={() => decide(() => approve({ requestKey }))}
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
