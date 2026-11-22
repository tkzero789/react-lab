/* Home page account button that opens the sign-in or account dialog */
"use client"

import React from "react"
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react"
import { MotionConfig } from "motion/react"
import { BotIcon, ChevronRightIcon, LogOut } from "lucide-react"

import StepTransition, {
  type Direction,
} from "@/app/apps/workout/components/step-transition"
import GoogleIcon from "@/components/icons/google-icon"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { useGoogleSignIn, useSignOut } from "@/hooks/use-auth-actions"
import { authClient } from "@/lib/auth-client"
import { AgentAccess, NewToken } from "./agent-access"

type Step =
  | { name: "account" }
  | { name: "agents" }
  | { name: "token"; token: string }

const STEP_DEPTH: Record<Step["name"], number> = {
  account: 0,
  agents: 1,
  token: 2,
}
const INITIAL_NAV = {
  step: { name: "account" } as Step,
  direction: 1 as Direction,
}

export default function UserMenu() {
  return (
    <>
      <Unauthenticated>
        <SignInDialog />
      </Unauthenticated>
      <AuthLoading>
        <TriggerSkeleton />
      </AuthLoading>
      <Authenticated>
        <AccountDialog />
      </Authenticated>
    </>
  )
}

function TriggerSkeleton() {
  /* Match the outline button frame so the trigger does not shift when auth resolves */
  return (
    <div className="inline-flex h-12 items-center gap-1.5 rounded-md border bg-background px-2.5">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      <div className="grid flex-1 gap-1">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3 w-32" />
      </div>
    </div>
  )
}

function SignInDialog() {
  const { isSigningIn, signIn } = useGoogleSignIn()

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button variant="outline" className="h-12">
            <GoogleIcon />
            Sign in with Google
          </Button>
        }
      />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Sign in</DialogTitle>
        </DialogHeader>
        <DialogBody className="pb-4">
          <Button
            className="w-full"
            variant="outline"
            onClick={signIn}
            disabled={isSigningIn}
          >
            {isSigningIn ? <Spinner /> : <GoogleIcon />}
            Continue with Google
          </Button>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

function AccountDialog() {
  const { data: session } = authClient.useSession()
  const { isSigningOut, signOut } = useSignOut()
  const [nav, setNav] = React.useState(INITIAL_NAV)
  const { step, direction } = nav

  const user = session?.user
  /* Convex can report Authenticated before the session query returns */
  if (!user) return <TriggerSkeleton />

  const initial = user.name.charAt(0).toUpperCase() || "?"

  function go(next: Step) {
    setNav((prev) => ({
      step: next,
      direction: STEP_DEPTH[next.name] >= STEP_DEPTH[prev.step.name] ? 1 : -1,
    }))
  }

  /* Reset after the close animation, so the user does not see the step change. The reset also drops a new token from memory. */
  function handleOpenChangeComplete(isOpen: boolean) {
    if (!isOpen) setNav(INITIAL_NAV)
  }

  let title: string
  let body: React.ReactNode
  let footer: React.ReactNode

  if (step.name === "agents") {
    title = "Agent access"
    body = (
      <AgentAccess onTokenCreated={(token) => go({ name: "token", token })} />
    )
    footer = (
      <Button
        variant="ghost"
        onClick={() => go({ name: "account" })}
        className="mr-auto"
      >
        Back
      </Button>
    )
  } else if (step.name === "token") {
    title = "New token"
    body = <NewToken token={step.token} />
    footer = (
      <Button onClick={() => go({ name: "agents" })} className="w-full">
        Done
      </Button>
    )
  } else {
    title = "Account"
    body = (
      <div className="flex flex-col gap-6 pt-1 pb-4">
        <div className="flex items-center gap-2">
          <Avatar className="size-12">
            <AvatarImage src={user.image ?? undefined} />
            <AvatarFallback>{initial}</AvatarFallback>
          </Avatar>
          <div className="grid text-sm">
            <span className="font-medium">{user.name}</span>
            <span className="text-muted-foreground">{user.email}</span>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => go({ name: "agents" })}
          className="h-auto justify-start gap-3 p-3 text-left"
        >
          <BotIcon className="text-muted-foreground" />
          <span className="grid flex-1">
            <span className="font-medium">Agent access</span>
            <span className="text-xs font-normal whitespace-normal text-muted-foreground">
              Connect Claude or another AI agent to your trips
            </span>
          </span>
          <ChevronRightIcon />
        </Button>
      </div>
    )
    footer = (
      /* Sign-out flips Convex to Unauthenticated, so this dialog unmounts and needs no close call */
      <Button
        variant="outline"
        onClick={signOut}
        disabled={isSigningOut}
        className="w-full"
      >
        {isSigningOut ? <Spinner /> : <LogOut />}
        Sign out
      </Button>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <Dialog onOpenChangeComplete={handleOpenChangeComplete}>
        <DialogTrigger
          render={
            <Button variant="outline" className="h-12">
              <Avatar className="size-8">
                <AvatarImage src={user.image ?? undefined} />
                <AvatarFallback className="rounded-full bg-muted text-xs text-foreground">
                  {initial}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </div>
            </Button>
          }
        />
        <DialogContent
          fixedHeight
          className="md:h-[min(36rem,calc(100dvh-4rem))] md:max-w-md"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <DialogBody className="overflow-hidden p-0">
            <StepTransition stepKey={step.name} direction={direction} fill>
              {body}
            </StepTransition>
          </DialogBody>
          <DialogFooter>{footer}</DialogFooter>
        </DialogContent>
      </Dialog>
    </MotionConfig>
  )
}
