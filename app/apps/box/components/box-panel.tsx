"use client"

/* Side panel that edits a box: its name and its picture. Each change saves at once. */

import { api } from "@/convex/_generated/api"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import React from "react"
import AttachmentField from "@/components/attachments/attachment-field"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import DeleteDialog from "../../components/delete-dialog"
import PanelHeader from "../../components/panel-header"
import type { BoxDetail } from "../types"

type BoxPatch = Omit<FunctionArgs<typeof api.boxes.update>, "id">

type Props = {
  box: BoxDetail
  itemCount: number
  onClose: () => void
  onDeleted: () => void
}

function countItems(count: number) {
  return count === 1 ? "1 item" : `${count} items`
}

export default function BoxPanel({
  box,
  itemCount,
  onClose,
  onDeleted,
}: Props) {
  const id = React.useId()
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)

  const updateBox = useConvexMutation(api.boxes.update)
  const { mutate: save } = useMutation({
    mutationFn: (patch: BoxPatch) => updateBox({ id: box._id, ...patch }),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.boxes.remove),
    onSuccess: () => {
      setIsDeleteOpen(false)
      onDeleted()
    },
    onError: (error) => toast.error(error.message),
  })

  const nameField = useCommitOnBlur(box.name, (next) => {
    const name = next.trim()
    if (!name || name === box.name) return false
    save({ name })
  })

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PanelHeader
        title="Box"
        deleteLabel="Delete box"
        onDelete={() => setIsDeleteOpen(true)}
        onClose={onClose}
      />

      <div>
        <label htmlFor={`${id}-name`} className="sr-only">
          Box name
        </label>
        <textarea
          id={`${id}-name`}
          rows={1}
          {...nameField}
          className="-mx-2.5 field-sizing-content w-[calc(100%+1.25rem)] resize-none rounded-md bg-transparent px-2.5 py-1.5 text-xl leading-snug font-medium outline-none hover:bg-button-ghost-hover focus-visible:bg-input focus-visible:ring-1 focus-visible:ring-ring active:bg-button-ghost-hover"
        />
      </div>

      <dl className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-x-4 gap-y-6">
        <dt className="pt-1 text-sm text-muted-foreground">Picture</dt>
        <dd>
          <AttachmentField
            files={box.pictureFile ? [box.pictureFile] : []}
            max={1}
            accept="image/*"
            label="Picture"
            allowLinks
            onSave={([picture]) => save({ picture: picture ?? null })}
          />
        </dd>
      </dl>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete this box?"
        description={
          itemCount > 0
            ? `“${box.name}” will be deleted. Its ${countItems(itemCount)} move to Unboxed.`
            : `“${box.name}” will be deleted.`
        }
        isPending={isDeleting}
        onConfirm={() => remove({ id: box._id })}
      />
    </div>
  )
}
