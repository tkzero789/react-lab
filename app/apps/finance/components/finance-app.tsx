"use client"

/* Finance app with the views on the left, the selected view in the middle, and the open item in a sheet on the right */

import React from "react"
import { convexQuery } from "@convex-dev/react-query"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { isSameMonth, subMonths } from "date-fns"
import { useSearchParams } from "next/navigation"
import SidePanel from "@/components/layout/side-panel"
import Loader from "@/components/ui/loader"
import { api } from "@/convex/_generated/api"
import type { Id } from "@/convex/_generated/dataModel"
import { MIN_WIDTH, useMediaQuery } from "@/hooks/use-media-query"
import { cn } from "@/lib/utils"
import {
  ALL,
  type Account,
  type Budget,
  type BudgetFilter,
  type Transaction,
} from "../lib/transactions"
import {
  DEFAULT_VIEW,
  formatMonth,
  parseMonth,
  parseView,
  setParams,
  VIEWS,
  type View,
} from "../lib/views"
import AccountDetails from "./account-details"
import AccountsView from "./accounts-view"
import AddAccount from "./add-account"
import AddBudget from "./add-budget"
import AddTransaction from "./add-transaction"
import BudgetDetails from "./budget-details"
import BudgetsView from "./budgets-view"
import FinanceMenu from "./finance-menu"
import FinanceNav from "./finance-nav"
import MonthSwitcher from "./month-switcher"
import Overview from "./overview"
import TransactionDetails from "./transaction-details"
import TransactionTable from "./transaction-table"

/* The view and the month are in the URL, so a refresh or a shared link opens the same place */
const VIEW_PARAM = "view"
const MONTH_PARAM = "month"

/* Store only the ID, so the panel always shows the live item and closes when the item is gone */
type Selection =
  | { kind: "transaction"; id: Id<"transactions"> }
  | { kind: "budget"; id: Id<"budgets"> }
  | { kind: "account"; id: Id<"accounts"> }

type Panel =
  | { kind: "transaction"; item: Transaction }
  | { kind: "budget"; item: Budget }
  | { kind: "account"; item: Account }

export default function FinanceApp() {
  const searchParams = useSearchParams()
  const view = parseView(searchParams.get(VIEW_PARAM))
  const monthParam = searchParams.get(MONTH_PARAM)
  const month = React.useMemo(() => parseMonth(monthParam), [monthParam])
  const isNavInline = useMediaQuery(MIN_WIDTH.md)

  const [isNavOpen, setIsNavOpen] = React.useState(false)
  const [budgetFilter, setBudgetFilter] = React.useState<BudgetFilter>(ALL)
  const [selection, setSelection] = React.useState<Selection | null>(null)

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

  const panel = React.useMemo((): Panel | null => {
    if (selection?.kind === "transaction") {
      const item = transactions?.find((t) => t._id === selection.id)
      return item ? { kind: "transaction", item } : null
    }
    if (selection?.kind === "budget") {
      const item = budgets?.find((b) => b._id === selection.id)
      return item ? { kind: "budget", item } : null
    }
    if (selection?.kind === "account") {
      const item = accounts?.find((a) => a._id === selection.id)
      return item ? { kind: "account", item } : null
    }
    return null
  }, [selection, transactions, budgets, accounts])

  /* A closing sheet stays on screen after the selection clears, so it keeps the last content */
  const [lastPanel, setLastPanel] = React.useState(panel)
  if (panel && panel !== lastPanel) setLastPanel(panel)
  const shownPanel = panel ?? lastPanel

  function closePanel() {
    setSelection(null)
  }

  function selectView(next: View) {
    setIsNavOpen(false)
    closePanel()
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
          openId={selection?.kind === "transaction" ? selection.id : undefined}
          onOpen={(t) => setSelection({ kind: "transaction", id: t._id })}
          onCheck={closePanel}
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
          openId={selection?.kind === "budget" ? selection.id : undefined}
          onOpen={(b) => setSelection({ kind: "budget", id: b._id })}
        />
      )
    }
    if (view === "accounts") {
      return (
        <AccountsView
          accounts={accounts}
          transactions={transactions}
          openId={selection?.kind === "account" ? selection.id : undefined}
          onOpen={(a) => setSelection({ kind: "account", id: a._id })}
        />
      )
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

  function renderPanel() {
    if (shownPanel?.kind === "transaction") {
      return (
        <TransactionDetails
          /* A new key resets the form state when the user opens another item */
          key={shownPanel.item._id}
          transaction={shownPanel.item}
          budgets={budgets ?? []}
          accounts={accounts ?? []}
          onClose={closePanel}
        />
      )
    }
    if (shownPanel?.kind === "budget") {
      return (
        <BudgetDetails
          key={shownPanel.item._id}
          budget={shownPanel.item}
          budgets={budgets ?? []}
          onClose={closePanel}
        />
      )
    }
    if (shownPanel?.kind === "account") {
      return (
        <AccountDetails
          key={shownPanel.item._id}
          account={shownPanel.item}
          accounts={accounts ?? []}
          onClose={closePanel}
        />
      )
    }
    return null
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

      {/* The middle panel needs the full width for its tables, so the right panel is always a sheet. The sheet is not modal, so the user can open another row while it shows. */}
      <SidePanel
        side="right"
        label="Finance details"
        inline={false}
        modal={false}
        open={panel !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) closePanel()
        }}
      >
        {renderPanel()}
      </SidePanel>
    </div>
  )
}
