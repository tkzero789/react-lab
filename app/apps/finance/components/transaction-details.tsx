"use client"

/* Dialog that shows one transaction in its form, to edit or delete it */

import React from "react"
import { useMutation } from "convex/react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { api } from "@/convex/_generated/api"
import { toast } from "@/lib/toast"
import {
  TYPE_LABELS,
  type Account,
  type Budget,
  type Transaction,
} from "../lib/transactions"
import TransactionForm, { type TransactionInput } from "./transaction-form"

type Props = {
  /* Stays set after the dialog closes, so the content does not empty during the close animation */
  transaction: Transaction | null
  open: boolean
  onOpenChange: (open: boolean) => void
  budgets: Budget[]
  accounts: Account[]
}

export default function TransactionDetails({
  transaction,
  open,
  onOpenChange,
  budgets,
  accounts,
}: Props) {
  const updateTransaction = useMutation(api.transactions.update)
  const removeTransactions = useMutation(api.transactions.remove)
  const [isPending, startTransition] = React.useTransition()

  function handleUpdate(input: TransactionInput) {
    if (!transaction) return
    startTransition(async () => {
      try {
        await updateTransaction({ id: transaction._id, transaction: input })
        onOpenChange(false)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not save transaction"
        )
      }
    })
  }

  function handleRemove() {
    if (!transaction) return
    onOpenChange(false)
    removeTransactions({ ids: [transaction._id] }).catch(() =>
      toast.error("Could not delete transaction")
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {transaction ? TYPE_LABELS[transaction.type] : "Transaction"}
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-1 flex-col p-0">
          {transaction && (
            <TransactionForm
              /* A new key resets the form state when the user opens another row */
              key={transaction._id}
              budgets={budgets}
              accounts={accounts}
              transaction={transaction}
              onSubmit={handleUpdate}
              submitLabel="Save Changes"
              isPending={isPending}
              footerStart={
                <AlertDialog>
                  <AlertDialogTrigger
                    render={
                      <Button variant="ghost" className="text-destructive">
                        Delete
                      </Button>
                    }
                  />
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogDescription>
                        Delete this transaction? You cannot undo this.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        onClick={handleRemove}
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              }
            />
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
