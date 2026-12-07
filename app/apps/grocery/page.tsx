"use client"

import DashboardBreadcrumb from "../components/dashboard-breadcrumb"
import DashboardContainer from "@/components/layout/dashboard-container"
import { pathClient } from "@/lib/path-client"
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react"
import SignInPrompt from "../components/sign-in-prompt"
import Loader from "@/components/ui/loader"
import GroceryApp from "./components/grocery-app"
import { Suspense } from "react"

export default function GroceryPage() {
  return (
    <>
      <DashboardBreadcrumb
        breadcrumbs={[
          {
            title: "Apps",
            href: pathClient("/apps"),
          },
          {
            title: "Grocery",
          },
        ]}
      />
      <DashboardContainer className="flex max-w-none flex-1 flex-col p-0">
        <Unauthenticated>
          <SignInPrompt description="Plan your shopping list and sort it into groups" />
        </Unauthenticated>
        <AuthLoading>
          <Loader />
        </AuthLoading>
        <Authenticated>
          {/* useSearchParams in GroceryApp needs a Suspense boundary for prerendering */}
          <Suspense fallback={<Loader />}>
            <GroceryApp />
          </Suspense>
        </Authenticated>
      </DashboardContainer>
    </>
  )
}
