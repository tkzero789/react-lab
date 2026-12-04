"use client"

/* Side panel that edits a box: its name, its picture, and its tags. Each change saves at once. */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import { PlusIcon, Trash2Icon } from "lucide-react"
import React from "react"
import AttachmentField from "@/components/attachments/attachment-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { MAX_TAG_LENGTH, MAX_TAGS_PER_BOX } from "@/types/box"
import DeleteDialog from "../../components/delete-dialog"
import NameInput from "../../components/name-input"
import PanelHeader, { IconButton } from "../../components/panel-header"
import type { BoxDetail, Tag } from "../types"

type BoxPatch = Omit<FunctionArgs<typeof api.boxes.update>, "id">

type Props = {
  box: BoxDetail
  onClose: () => void
  onDeleted: () => void
}

function countItems(count: number) {
  return count === 1 ? "1 item" : `${count} items`
}

export default function BoxPanel({ box, onClose, onDeleted }: Props) {
  const id = React.useId()
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)
  const [isAddingTag, setIsAddingTag] = React.useState(false)
  /* The dialog keeps showing the tag and its count during the close animation, after the delete */
  const [tagToDelete, setTagToDelete] = React.useState<{
    tag: Tag
    count: number
  } | null>(null)
  const [isTagDeleteOpen, setIsTagDeleteOpen] = React.useState(false)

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

  const { mutate: createTag } = useMutation({
    mutationFn: useConvexMutation(api.boxTags.create),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: removeTag, isPending: isDeletingTag } = useMutation({
    mutationFn: useConvexMutation(api.boxTags.remove),
    onSuccess: () => setIsTagDeleteOpen(false),
    onError: (error) => toast.error(error.message),
  })

  const nameField = useCommitOnBlur(box.name, (next) => {
    const name = next.trim()
    if (!name || name === box.name) return false
    save({ name })
  })

  const tags = [...box.tags].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  )

  function tagUseCount(tagId: Id<"boxTags">) {
    return box.items.filter((item) => item.tagIds.includes(tagId)).length
  }

  /* An unused tag goes at once. A tag on items asks first, because the items lose it. */
  function requestTagDelete(tag: Tag) {
    const count = tagUseCount(tag._id)
    if (count === 0) {
      removeTag({ id: tag._id })
      return
    }
    setTagToDelete({ tag, count })
    setIsTagDeleteOpen(true)
  }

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

        <dt className="pt-2 text-sm text-muted-foreground">Tags</dt>
        <dd className="flex flex-col gap-2">
          {tags.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {tags.map((tag) => (
                <TagRow
                  key={tag._id}
                  tag={tag}
                  itemCount={tagUseCount(tag._id)}
                  onDelete={() => requestTagDelete(tag)}
                />
              ))}
            </ul>
          ) : (
            <p className="pt-2 text-sm text-muted-foreground">
              Add tags, such as Winter or Fragile, to sort the items of this
              box.
            </p>
          )}
          {isAddingTag ? (
            <NameInput
              label="New tag name"
              placeholder="Tag name"
              maxLength={MAX_TAG_LENGTH}
              keepOpen
              onSubmit={(name) => createTag({ boxId: box._id, name })}
              onClose={() => setIsAddingTag(false)}
            />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              disabled={tags.length >= MAX_TAGS_PER_BOX}
              onClick={() => setIsAddingTag(true)}
              className="self-start text-muted-foreground"
            >
              <PlusIcon data-icon="inline-start" />
              New tag
            </Button>
          )}
        </dd>
      </dl>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete this box?"
        description={`“${box.name}” and its ${countItems(box.items.length)} will be deleted. You cannot undo this.`}
        isPending={isDeleting}
        onConfirm={() => remove({ id: box._id })}
      />

      <DeleteDialog
        open={isTagDeleteOpen}
        onOpenChange={setIsTagDeleteOpen}
        title="Delete this tag?"
        description={
          tagToDelete
            ? `“${tagToDelete.tag.name}” will be removed from ${countItems(tagToDelete.count)}. The items stay in the box.`
            : ""
        }
        isPending={isDeletingTag}
        onConfirm={() => {
          if (tagToDelete) removeTag({ id: tagToDelete.tag._id })
        }}
      />
    </div>
  )
}

function TagRow({
  tag,
  itemCount,
  onDelete,
}: {
  tag: Tag
  itemCount: number
  onDelete: () => void
}) {
  const { mutate: rename } = useMutation({
    mutationFn: useConvexMutation(api.boxTags.rename),
    onError: (error) => toast.error(error.message),
  })

  const nameField = useCommitOnBlur(tag.name, (next) => {
    const name = next.trim()
    if (!name || name === tag.name) return false
    rename({ id: tag._id, name })
  })

  return (
    <li className="flex items-center gap-2">
      <Input
        aria-label={`Tag name: ${tag.name}`}
        maxLength={MAX_TAG_LENGTH}
        {...nameField}
        className="h-8 min-w-0 flex-1"
      />
      <span className="w-14 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        {countItems(itemCount)}
      </span>
      <IconButton label={`Delete tag ${tag.name}`} onClick={onDelete}>
        <Trash2Icon />
      </IconButton>
    </li>
  )
}
