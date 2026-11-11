"use client"

import DashboardBreadcrumb from "../components/dashboard-breadcrumb"
import DashboardContainer from "@/components/layout/dashboard-container"
import { pathClient } from "@/lib/path-client"
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react"
import SignInPrompt from "../components/sign-in-prompt"
import Loader from "@/components/ui/loader"
import TripApp from "./components/trip-app"
import { Suspense } from "react"

export default function TripPage() {
  return (
    <>
      <DashboardBreadcrumb
        breadcrumbs={[
          {
            title: "Apps",
            href: pathClient("/apps"),
          },
          {
            title: "Trip",
          },
        ]}
      />
      <DashboardContainer className="flex max-w-none flex-1 flex-col p-0">
        <Unauthenticated>
          <SignInPrompt description="Plan your trips day by day and present them" />
        </Unauthenticated>
        <AuthLoading>
          <Loader />
        </AuthLoading>
        <Authenticated>
          {/* useSearchParams in TripApp needs a Suspense boundary for prerendering */}
          <Suspense fallback={<Loader />}>
            <TripApp />
          </Suspense>
        </Authenticated>
      </DashboardContainer>
    </>
  )
}
