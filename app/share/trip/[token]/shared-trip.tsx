"use client"

/* Read-only presentation of a shared trip. The viewer does not sign in. */

import { useQuery } from "convex/react"
import { LinkIcon } from "lucide-react"
import QueryProvider from "@/app/apps/components/query-provider"
import TripPresentation from "@/app/apps/trip/components/present/trip-presentation"
import { ThemeProvider } from "@/components/theme/theme-provider"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import Loader from "@/components/ui/loader"
import { api } from "@/convex/_generated/api"

export default function SharedTrip({ token }: { token: string }) {
  const trip = useQuery(api.trips.getShared, { token })

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {/* The attachments use React Query, also when they are read-only */}
      <QueryProvider>
        {/* The slides cut the stop numbers out with the popover color, so the page uses it too */}
        <main className="relative flex h-dvh flex-col bg-popover text-sm text-popover-foreground">
          {trip === undefined ? (
            <Loader />
          ) : trip === null ? (
            <Empty className="flex-1">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <LinkIcon />
                </EmptyMedia>
                <EmptyTitle>This link does not work</EmptyTitle>
                <EmptyDescription>
                  The owner stopped sharing this trip, or the link is wrong. Ask
                  them for a new link.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <title>{`${trip.name} · React Lab`}</title>
              <TripPresentation trip={trip} startSlide={0} variant="page" />
            </>
          )}
        </main>
      </QueryProvider>
    </ThemeProvider>
  )
}
