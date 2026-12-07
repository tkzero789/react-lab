"use client"

/* Side panel that edits one budget, or deletes it and moves its transactions. Each change saves at once, so the panel has no Save button. */

import React from "react"
import { useMutation, useQuery } from "convex/react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { api } from "@/convex/_generated/api"
import { toast } from "@/lib/toast"
import PanelHeader from "../../components/panel-header"
import { UNASSIGNED, type Budget, type BudgetKey } from "../lib/transactions"
import BudgetForm, { type BudgetFormValues } from "./budget-form"

type Props = {
  budget: Budget
  budgets: Budget[]
  onClose: () => void
}

export default function BudgetDetails({ budget, budgets, onClose }: Props) {
  const updateBudget = useMutation(api.budgets.update)
  const removeBudget = useMutation(api.budgets.remove)
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)
  const [moveTo, setMoveTo] = React.useState<BudgetKey>(UNASSIGNED)
  const [isPending, startTransition] = React.useTransition()

  /* Count only while the delete dialog is open, so the panel does not load all the transactions of the budget */
  const transactionCount = useQuery(
    api.budgets.transactionCount,
    isDeleteOpen ? { id: budget._id } : "skip"
  )

  const moveItems: { value: BudgetKey; label: string }[] = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...budgets
      .filter((b) => b._id !== budget._id)
      .map((b) => ({ value: b._id, label: b.name })),
  ]

  async function handleSave(values: BudgetFormValues) {
    try {
      await updateBudget({ id: budget._id, ...values })
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save budget"
      )
      throw error
    }
  }

  function handleRemove() {
    startTransition(async () => {
      try {
        await removeBudget({
          id: budget._id,
          moveTo: moveTo === UNASSIGNED ? undefined : moveTo,
        })
        setIsDeleteOpen(false)
        onClose()
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not delete budget"
        )
      }
    })
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="p-4 pb-0">
        <PanelHeader
          title="Budget"
          deleteLabel="Delete budget"
          onDelete={() => setIsDeleteOpen(true)}
          onClose={onClose}
        />
      </div>

      <BudgetForm budget={budget} onAutosave={handleSave} />

      <AlertDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) setMoveTo(UNASSIGNED)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {budget.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {transactionCount === undefined
                ? "Checking for transactions in this budget."
                : transactionCount === 0
                  ? "No transactions use this budget."
                  : `${transactionCount} ${transactionCount === 1 ? "transaction uses" : "transactions use"} this budget in all months. Choose where to move them.`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {transactionCount !== undefined && transactionCount > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Move to</span>
              <Select<BudgetKey>
                items={moveItems}
                value={moveTo}
                onValueChange={(value) => value && setMoveTo(value)}
              >
                <SelectTrigger className="w-full" aria-label="Move to">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {moveItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={transactionCount === undefined || isPending}
              onClick={handleRemove}
            >
              {isPending && <Spinner />}
              {transactionCount ? "Move and Delete" : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
