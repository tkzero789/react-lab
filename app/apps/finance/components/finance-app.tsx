"use client"

/* Finance app with the views on the left and the selected view in the middle. The middle panel is always on screen. */

import React from "react"
import { convexQuery } from "@convex-dev/react-query"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { isSameMonth, subMonths } from "date-fns"
import { useSearchParams } from "next/navigation"
import SidePanel from "@/components/layout/side-panel"
import Loader from "@/components/ui/loader"
import { api } from "@/convex/_generated/api"
import { MIN_WIDTH, useMediaQuery } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"
import { ALL, type BudgetFilter } from "../lib/transactions"
import {
  DEFAULT_VIEW,
  formatMonth,
  parseMonth,
  parseView,
  setParams,
  VIEWS,
  type View,
} from "../lib/views"
import AccountsView from "./accounts-view"
import AddAccount from "./add-account"
import AddBudget from "./add-budget"
import AddTransaction from "./add-transaction"
import BudgetsView from "./budgets-view"
import FinanceMenu from "./finance-menu"
import FinanceNav from "./finance-nav"
import MonthSwitcher from "./month-switcher"
import Overview from "./overview"
import TransactionTable from "./transaction-table"

/* The view and the month are in the URL, so a refresh or a shared link opens the same place */
const VIEW_PARAM = "view"
const MONTH_PARAM = "month"

export default function FinanceApp() {
  const searchParams = useSearchParams()
  const view = parseView(searchParams.get(VIEW_PARAM))
  const monthParam = searchParams.get(MONTH_PARAM)
  const month = React.useMemo(() => parseMonth(monthParam), [monthParam])
  const isNavInline = useMediaQuery(MIN_WIDTH.md)

  const [isNavOpen, setIsNavOpen] = React.useState(false)
  const [budgetFilter, setBudgetFilter] = React.useState<BudgetFilter>(ALL)

  /* A sheet must not open again when the window becomes narrow */
  if (isNavInline && isNavOpen) setIsNavOpen(false)

  const { data: budgets } = useQuery(convexQuery(api.budgets.list, {}))
  const { data: accounts } = useQuery(convexQuery(api.accounts.list, {}))
  /* Keep the previous month on screen while the next month loads */
  const { data: transactions, isPlaceholderData } = useQuery({
    ...convexQuery(api.transactions.listByMonth, { month: formatMonth(month) }),
    placeholderData: keepPreviousData,
  })
  /* Only the overview compares with last month */
  const { data: lastMonthTransactions } = useQuery({
    ...convexQuery(api.transactions.listByMonth, {
      month: formatMonth(subMonths(month, 1)),
    }),
    enabled: view === "overview",
    placeholderData: keepPreviousData,
  })

  function selectView(next: View) {
    setIsNavOpen(false)
    setParams({ [VIEW_PARAM]: next === DEFAULT_VIEW ? null : next })
  }

  function showTransactions(filter: BudgetFilter) {
    setBudgetFilter(filter)
    selectView("transactions")
  }

  function changeMonth(next: Date) {
    setParams({
      [MONTH_PARAM]: isSameMonth(next, new Date()) ? null : formatMonth(next),
    })
  }

  const viewLabel = VIEWS.find((item) => item.id === view)?.label

  /* Each view adds its own kind of item, so the header shows one primary action */
  function renderAction() {
    if (view === "budgets") {
      return <AddBudget budgetCount={budgets?.length ?? 0} />
    }
    if (view === "accounts") {
      return <AddAccount accounts={accounts ?? []} />
    }
    return <AddTransaction budgets={budgets ?? []} accounts={accounts ?? []} />
  }

  function renderView() {
    if (
      budgets === undefined ||
      accounts === undefined ||
      transactions === undefined
    ) {
      return <Loader />
    }

    if (view === "transactions") {
      return (
        <TransactionTable
          transactions={transactions}
          budgets={budgets}
          accounts={accounts}
          budgetFilter={budgetFilter}
          onBudgetFilterChange={setBudgetFilter}
        />
      )
    }
    if (view === "budgets") {
      return (
        <BudgetsView
          month={month}
          budgets={budgets}
          transactions={transactions}
          onShowTransactions={showTransactions}
        />
      )
    }
    if (view === "accounts") {
      return <AccountsView accounts={accounts} transactions={transactions} />
    }
    return (
      <Overview
        month={month}
        budgets={budgets}
        accounts={accounts}
        transactions={transactions}
        lastMonthTransactions={lastMonthTransactions}
        onSelectView={selectView}
      />
    )
  }

  return (
    <div className="grid flex-1 grid-cols-1 md:grid-cols-[13rem_minmax(0,1fr)]">
      <SidePanel
        side="left"
        label="Finance views"
        inline={isNavInline}
        open={isNavOpen}
        onOpenChange={setIsNavOpen}
      >
        <FinanceNav
          view={view}
          counts={{
            transactions: transactions?.length,
            budgets: budgets?.length,
            accounts: accounts?.length,
          }}
          onSelectView={selectView}
        />
      </SidePanel>

      <section aria-label={viewLabel} className="min-w-0">
        <FinanceMenu onOpen={() => setIsNavOpen(true)} />
        <div className="flex flex-col gap-6 p-4 pt-0 md:p-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="truncate text-xl font-semibold">{viewLabel}</h1>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <MonthSwitcher month={month} onMonthChange={changeMonth} />
              {renderAction()}
            </div>
          </div>

          <div
            className={cn(
              "transition-opacity",
              isPlaceholderData && "opacity-60"
            )}
          >
            {renderView()}
          </div>
        </div>
      </section>
    </div>
  )
}
