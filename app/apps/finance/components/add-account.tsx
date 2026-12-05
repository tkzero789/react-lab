"use client"

/* Button and dialog that add an account, up to the per-user cap */

import React from "react"
import { useMutation } from "convex/react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { MAX_ACCOUNTS } from "@/types/finance"
import type { Account } from "../lib/transactions"
import AccountForm, { type AccountFormValues } from "./account-form"

type Props = {
  accounts: Account[]
  /* The page header uses the primary button. An empty state uses outline, so the screen keeps one primary action. */
  variant?: "default" | "outline"
}

export default function AddAccount({ accounts, variant = "default" }: Props) {
  const createAccount = useMutation(api.accounts.create)
  const [open, setOpen] = React.useState(false)
  const [isPending, startTransition] = React.useTransition()
  const isFull = accounts.length >= MAX_ACCOUNTS

  function handleCreate(values: AccountFormValues) {
    startTransition(async () => {
      try {
        await createAccount(values)
        setOpen(false)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not add account"
        )
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={variant}
            disabled={isFull}
            title={
              isFull ? `You can have up to ${MAX_ACCOUNTS} accounts` : undefined
            }
          >
            <Plus data-icon="inline-start" />
            Add Account
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Account</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-1 flex-col p-0">
          <AccountForm
            accounts={accounts}
            onSubmit={handleCreate}
            submitLabel="Add Account"
            isPending={isPending}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
