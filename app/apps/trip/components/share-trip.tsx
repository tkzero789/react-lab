"use client"

/* Share button and popover that create, copy, reset, and remove the public link of a trip */

import { api } from "@/convex/_generated/api"
import { useConvexAction, useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  LinkIcon,
  RotateCcwIcon,
  Share2Icon,
} from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Spinner } from "@/components/ui/spinner"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { toast } from "@/lib/toast"
import type { TripDetail } from "../types"

/* The proxy serves /share on each host, so the link keeps the host of the page */
function shareUrl(token: string) {
  return `${window.location.origin}/share/trip/${token}`
}

export default function ShareTrip({ trip }: { trip: TripDetail }) {
  const [isCopied, setIsCopied] = React.useState(false)

  /* The check icon confirms the copy in place, so the user does not need to read a toast */
  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [isCopied])

  async function copy(token: string) {
    try {
      await navigator.clipboard.writeText(shareUrl(token))
      setIsCopied(true)
    } catch {
      toast.error("Could not copy the link")
    }
  }

  /* React Query cannot infer the result from the rest arguments of an action, so a plain function wraps it */
  const createLink = useConvexAction(api.trips.share)
  /* The user creates a link to send it, so a new link goes to the clipboard at once */
  const { mutate: share, isPending: isSharing } = useMutation({
    mutationFn: (id: TripDetail["_id"]) => createLink({ id }),
    onSuccess: (token) => copy(token),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: unshare, isPending: isUnsharing } = useMutation({
    mutationFn: useConvexMutation(api.trips.unshare),
    onError: (error) => toast.error(error.message),
  })

  const token = trip.shareToken
  const isBusy = isSharing || isUnsharing

  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  variant={token ? "muted" : "ghost"}
                  size="icon"
                  aria-label={token ? "Shared with a link" : "Share"}
                />
              }
            />
          }
        >
          <Share2Icon />
        </TooltipTrigger>
        <TooltipContent>
          {token ? "Shared with a link" : "Share the trip"}
        </TooltipContent>
      </Tooltip>

      <PopoverContent align="end" className="w-80 gap-4 p-4">
        <PopoverHeader>
          <PopoverTitle>Share the trip</PopoverTitle>
          <PopoverDescription>
            {token
              ? "Anyone with this link can view the trip as a presentation. They do not need to sign in, and they cannot edit it."
              : "Create a link that anyone can open to view the trip as a presentation. They do not need to sign in, and they cannot edit it."}
          </PopoverDescription>
        </PopoverHeader>

        {token ? (
          <>
            <div className="flex items-center gap-1">
              <Input
                readOnly
                aria-label="Share link"
                value={shareUrl(token)}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 text-xs"
              />
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={isCopied ? "Copied" : "Copy the link"}
                      onClick={() => copy(token)}
                    />
                  }
                >
                  {isCopied ? <CheckIcon /> : <CopyIcon />}
                </TooltipTrigger>
                <TooltipContent>
                  {isCopied ? "Copied" : "Copy the link"}
                </TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Open the link"
                      nativeButton={false}
                      render={
                        <a
                          href={shareUrl(token)}
                          target="_blank"
                          rel="noreferrer"
                        />
                      }
                    />
                  }
                >
                  <ExternalLinkIcon />
                </TooltipTrigger>
                <TooltipContent>Open the link</TooltipContent>
              </Tooltip>
            </div>

            {/* Both actions protect the trip when a link leaks, so they run at once without a confirmation */}
            <div className="flex items-center justify-between gap-2">
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => share(trip._id)}
                    />
                  }
                >
                  {isSharing ? (
                    <Spinner data-icon="inline-start" />
                  ) : (
                    <RotateCcwIcon data-icon="inline-start" />
                  )}
                  Reset link
                </TooltipTrigger>
                <TooltipContent>
                  Make a new link. The old link stops working.
                </TooltipContent>
              </Tooltip>
              <Button
                variant="ghost-destructive"
                size="sm"
                disabled={isBusy}
                onClick={() => unshare({ id: trip._id })}
              >
                {isUnsharing ? <Spinner data-icon="inline-start" /> : null}
                Stop sharing
              </Button>
            </div>
          </>
        ) : (
          <Button disabled={isBusy} onClick={() => share(trip._id)}>
            {isSharing ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <LinkIcon data-icon="inline-start" />
            )}
            Create and copy link
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
