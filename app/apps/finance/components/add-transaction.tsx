"use client"

/* Button and dialog that add a transaction, one at a time or several in a row */

import React from "react"
import { useMutation } from "convex/react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { api } from "@/convex/_generated/api"
import { toast } from "@/lib/toast"
import type { Account, Budget } from "../lib/transactions"
import TransactionForm, { type TransactionInput } from "./transaction-form"

type Props = {
  budgets: Budget[]
  accounts: Account[]
}

export default function AddTransaction({ budgets, accounts }: Props) {
  const addTransaction = useMutation(api.transactions.add)
  const [open, setOpen] = React.useState(false)
  const [addAnother, setAddAnother] = React.useState(false)
  /* A new key mounts a fresh form, so the next entry starts empty */
  const [formKey, setFormKey] = React.useState(0)
  const [isPending, startTransition] = React.useTransition()

  function handleAdd(transaction: TransactionInput) {
    startTransition(async () => {
      try {
        await addTransaction({ transaction })
        if (addAnother) {
          toast.success("Transaction added")
          setFormKey((key) => key + 1)
        } else {
          setOpen(false)
        }
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not add transaction"
        )
      }
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setFormKey((key) => key + 1)
      }}
    >
      <DialogTrigger
        render={
          <Button>
            <Plus data-icon="inline-start" />
            Add Transaction
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Transaction</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-1 flex-col p-0">
          <TransactionForm
            key={formKey}
            budgets={budgets}
            accounts={accounts}
            onSubmit={handleAdd}
            submitLabel="Add Transaction"
            isPending={isPending}
            footerStart={
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={addAnother}
                  onCheckedChange={setAddAnother}
                />
                Add another
              </label>
            }
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
