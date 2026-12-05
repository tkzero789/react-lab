"use client"

/* Edit and delete menu for an account */

import React from "react"
import { useMutation, useQuery } from "convex/react"
import { EllipsisIcon } from "lucide-react"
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
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
}

type View = "edit" | "delete" | null

export default function AccountActions({ account, accounts }: Props) {
  const updateAccount = useMutation(api.accounts.update)
  const removeAccount = useMutation(api.accounts.remove)
  const [view, setView] = React.useState<View>(null)
  const [moveTo, setMoveTo] = React.useState<AccountKey>(NO_ACCOUNT)
  const [isPending, startTransition] = React.useTransition()
  const label = formatAccount(account)

  /* Count only while the delete dialog is open, so each row does not load all its transactions */
  const transactionCount = useQuery(
    api.accounts.transactionCount,
    view === "delete" ? { id: account._id } : "skip"
  )

  const moveItems: { value: AccountKey; label: string }[] = [
    { value: NO_ACCOUNT, label: "No account" },
    ...accounts
      .filter((a) => a._id !== account._id)
      .map((a) => ({ value: a._id, label: formatAccount(a) })),
  ]

  function close() {
    setView(null)
    setMoveTo(NO_ACCOUNT)
  }

  function handleUpdate(values: AccountFormValues) {
    startTransition(async () => {
      try {
        await updateAccount({ id: account._id, ...values })
        close()
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not save account"
        )
      }
    })
  }

  function handleRemove() {
    startTransition(async () => {
      try {
        await removeAccount({
          id: account._id,
          moveTo: moveTo === NO_ACCOUNT ? undefined : moveTo,
        })
        close()
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Could not delete account"
        )
      }
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Actions for ${label}`}
            >
              <EllipsisIcon />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setView("edit")}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setView("delete")}>
              Delete
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={view === "edit"} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Account</DialogTitle>
          </DialogHeader>
          <DialogBody className="flex flex-1 flex-col p-0">
            <AccountForm
              account={account}
              accounts={accounts}
              onSubmit={handleUpdate}
              submitLabel="Save Changes"
              isPending={isPending}
            />
          </DialogBody>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={view === "delete"}
        onOpenChange={(open) => !open && close()}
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
    </>
  )
}
