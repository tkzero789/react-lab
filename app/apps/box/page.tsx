"use client"

import DashboardBreadcrumb from "../components/dashboard-breadcrumb"
import DashboardContainer from "@/components/layout/dashboard-container"
import { pathClient } from "@/lib/path-client"
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react"
import SignInPrompt from "../components/sign-in-prompt"
import Loader from "@/components/ui/loader"
import BoxApp from "./components/box-app"
import { Suspense } from "react"

export default function BoxPage() {
  return (
    <>
      <DashboardBreadcrumb
        breadcrumbs={[
          {
            title: "Apps",
            href: pathClient("/apps"),
          },
          {
            title: "Box",
          },
        ]}
      />
      <DashboardContainer className="flex max-w-none flex-1 flex-col p-0">
        <Unauthenticated>
          <SignInPrompt description="Keep a list of what is in each box and suitcase" />
        </Unauthenticated>
        <AuthLoading>
          <Loader />
        </AuthLoading>
        <Authenticated>
          {/* useSearchParams in BoxApp needs a Suspense boundary for prerendering */}
          <Suspense fallback={<Loader />}>
            <BoxApp />
          </Suspense>
        </Authenticated>
      </DashboardContainer>
    </>
  )
}
