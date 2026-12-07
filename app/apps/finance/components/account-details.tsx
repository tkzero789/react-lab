"use client"

/* Side panel that edits one account, or deletes it and moves its transactions. Each change saves at once, so the panel has no Save button. */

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
import {
  formatAccount,
  NO_ACCOUNT,
  type Account,
  type AccountKey,
} from "../lib/transactions"
import AccountForm, { type AccountFormValues } from "./account-form"

type Props = {
  account: Account
  accounts: Account[]
  onClose: () => void
}

export default function AccountDetails({ account, accounts, onClose }: Props) {
  const updateAccount = useMutation(api.accounts.update)
  const removeAccount = useMutation(api.accounts.remove)
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)
  const [moveTo, setMoveTo] = React.useState<AccountKey>(NO_ACCOUNT)
  const [isPending, startTransition] = React.useTransition()
  const label = formatAccount(account)

  /* Count only while the delete dialog is open, so the panel does not load all the transactions of the account */
  const transactionCount = useQuery(
    api.accounts.transactionCount,
    isDeleteOpen ? { id: account._id } : "skip"
  )

  const moveItems: { value: AccountKey; label: string }[] = [
    { value: NO_ACCOUNT, label: "No account" },
    ...accounts
      .filter((a) => a._id !== account._id)
      .map((a) => ({ value: a._id, label: formatAccount(a) })),
  ]

  async function handleSave(values: AccountFormValues) {
    try {
      await updateAccount({ id: account._id, ...values })
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save account"
      )
      throw error
    }
  }

  function handleRemove() {
    startTransition(async () => {
      try {
        await removeAccount({
          id: account._id,
          moveTo: moveTo === NO_ACCOUNT ? undefined : moveTo,
        })
        setIsDeleteOpen(false)
        onClose()
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not delete account"
        )
      }
    })
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="p-4 pb-0">
        <PanelHeader
          title="Account"
          deleteLabel="Delete account"
          onDelete={() => setIsDeleteOpen(true)}
          onClose={onClose}
        />
      </div>

      <AccountForm
        account={account}
        accounts={accounts}
        onAutosave={handleSave}
      />

      <AlertDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) setMoveTo(NO_ACCOUNT)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {label}?</AlertDialogTitle>
            <AlertDialogDescription>
              {transactionCount === undefined
                ? "Checking for transactions on this account."
                : transactionCount === 0
                  ? "No transactions use this account."
                  : `${transactionCount} ${transactionCount === 1 ? "transaction uses" : "transactions use"} this account in all months. The transactions stay. Choose where to move them.`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {transactionCount !== undefined && transactionCount > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Move to</span>
              <Select<AccountKey>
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
