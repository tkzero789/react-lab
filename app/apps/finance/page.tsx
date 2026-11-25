"use client"

/* Finance app page with the sign-in gate */

import { Suspense } from "react"
import { Authenticated, AuthLoading, Unauthenticated } from "convex/react"
import DashboardContainer from "@/components/layout/dashboard-container"
import Loader from "@/components/ui/loader"
import { pathClient } from "@/lib/path-client"
import DashboardBreadcrumb from "../components/dashboard-breadcrumb"
import SignInPrompt from "../components/sign-in-prompt"
import FinanceApp from "./components/finance-app"

export default function FinancePage() {
  return (
    <>
      <DashboardBreadcrumb
        breadcrumbs={[
          { title: "Apps", href: pathClient("/apps") },
          { title: "Finance" },
        ]}
      />
      <DashboardContainer className="flex max-w-none flex-1 flex-col p-0">
        <Unauthenticated>
          <SignInPrompt description="Track your income, spending, and budgets" />
        </Unauthenticated>
        <AuthLoading>
          <Loader />
        </AuthLoading>
        <Authenticated>
          {/* useSearchParams in FinanceApp needs a Suspense boundary for prerendering */}
          <Suspense fallback={<Loader />}>
            <FinanceApp />
          </Suspense>
        </Authenticated>
      </DashboardContainer>
    </>
  )
}
