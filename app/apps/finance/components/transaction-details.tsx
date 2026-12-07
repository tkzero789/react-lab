"use client"

/* Side panel that edits one transaction and its attachments, or deletes it. Each change saves at once, so the panel has no Save button. */

import React from "react"
import { convexQuery } from "@convex-dev/react-query"
import { useQuery } from "@tanstack/react-query"
import { useMutation } from "convex/react"
import AttachmentField from "@/components/attachments/attachment-field"
import type { FileSource } from "@/components/attachments/file-source"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { api } from "@/convex/_generated/api"
import { toast } from "@/lib/toast"
import PanelHeader from "../../components/panel-header"
import {
  TYPE_LABELS,
  type Account,
  type Budget,
  type Transaction,
} from "../lib/transactions"
import TransactionForm, { type TransactionInput } from "./transaction-form"

type Props = {
  transaction: Transaction
  budgets: Budget[]
  accounts: Account[]
  onClose: () => void
}

export default function TransactionDetails({
  transaction,
  budgets,
  accounts,
  onClose,
}: Props) {
  const updateTransaction = useMutation(api.transactions.update)
  const removeTransactions = useMutation(api.transactions.remove)
  const setAttachments = useMutation(api.transactions.setAttachments)
  const { data: files } = useQuery(
    convexQuery(api.transactions.listFiles, { id: transaction._id })
  )
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)
  const fileCount = files?.length ?? 0

  async function handleSave(input: TransactionInput) {
    try {
      await updateTransaction({ id: transaction._id, transaction: input })
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not save transaction"
      )
      throw error
    }
  }

  function handleSaveFiles(attachments: FileSource[]) {
    setAttachments({ id: transaction._id, attachments }).catch((error) =>
      toast.error(
        error instanceof Error ? error.message : "Could not save attachments"
      )
    )
  }

  function handleRemove() {
    onClose()
    removeTransactions({ ids: [transaction._id] }).catch(() =>
      toast.error("Could not delete transaction")
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <div className="p-4 pb-0">
        <PanelHeader
          title={TYPE_LABELS[transaction.type]}
          deleteLabel="Delete transaction"
          onDelete={() => setIsDeleteOpen(true)}
          onClose={onClose}
        />
      </div>

      <TransactionForm
        budgets={budgets}
        accounts={accounts}
        transaction={transaction}
        onAutosave={handleSave}
        attachments={
          <AttachmentField
            files={files ?? []}
            allowLinks
            /* A save before the list loads would drop the saved files */
            disabled={files === undefined}
            onSave={handleSaveFiles}
          />
        }
      />

      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this transaction?</AlertDialogTitle>
            <AlertDialogDescription>
              {fileCount > 0
                ? `The transaction and its ${fileCount === 1 ? "file" : `${fileCount} files`} will be deleted. You cannot undo this.`
                : "You cannot undo this."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleRemove}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
