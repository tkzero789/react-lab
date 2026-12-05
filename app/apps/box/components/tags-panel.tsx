"use client"

/* Side panel that adds, renames, and deletes the tags that all boxes share */

import { api } from "@/convex/_generated/api"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { PlusIcon, Trash2Icon } from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { MAX_TAG_LENGTH, MAX_TAGS } from "@/types/box"
import DeleteDialog from "../../components/delete-dialog"
import NameInput from "../../components/name-input"
import PanelHeader, { IconButton } from "../../components/panel-header"
import type { Item, Tag } from "../types"

type Props = {
  tags: Tag[]
  /* Every item of the user, for the use count of each tag */
  items: Item[]
  onClose: () => void
}

function countItems(count: number) {
  return count === 1 ? "1 item" : `${count} items`
}

export default function TagsPanel({ tags: allTags, items, onClose }: Props) {
  const [isAddingTag, setIsAddingTag] = React.useState(false)
  /* The dialog keeps showing the tag and its count during the close animation, after the delete */
  const [tagToDelete, setTagToDelete] = React.useState<{
    tag: Tag
    count: number
  } | null>(null)
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)

  const { mutate: createTag } = useMutation({
    mutationFn: useConvexMutation(api.boxTags.create),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: removeTag, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.boxTags.remove),
    onSuccess: () => setIsDeleteOpen(false),
    onError: (error) => toast.error(error.message),
  })

  const tags = [...allTags].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  )

  function countUses(tag: Tag) {
    return items.filter((item) => item.tagIds.includes(tag._id)).length
  }

  /* An unused tag goes at once. A tag on items asks first, because the items lose it. */
  function requestDelete(tag: Tag) {
    const count = countUses(tag)
    if (count === 0) {
      removeTag({ id: tag._id })
      return
    }
    setTagToDelete({ tag, count })
    setIsDeleteOpen(true)
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PanelHeader title="Tags" onClose={onClose} />

      <div className="flex flex-col gap-2">
        {tags.length > 0 ? (
          <ul className="flex flex-col gap-1">
            {tags.map((tag) => (
              <TagRow
                key={tag._id}
                tag={tag}
                itemCount={countUses(tag)}
                onDelete={() => requestDelete(tag)}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Add tags, such as Winter or Fragile, to sort your items. Every box
            uses the same tags.
          </p>
        )}
        {isAddingTag ? (
          <NameInput
            label="New tag name"
            placeholder="Tag name"
            maxLength={MAX_TAG_LENGTH}
            keepOpen
            onSubmit={(name) => createTag({ name })}
            onClose={() => setIsAddingTag(false)}
          />
        ) : (
          <Button
            variant="ghost"
            size="sm"
            disabled={tags.length >= MAX_TAGS}
            onClick={() => setIsAddingTag(true)}
            className="self-start text-muted-foreground"
          >
            <PlusIcon data-icon="inline-start" />
            New tag
          </Button>
        )}
      </div>

      <DeleteDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="Delete this tag?"
        description={
          tagToDelete
            ? `“${tagToDelete.tag.name}” will be removed from ${countItems(tagToDelete.count)}. The items stay.`
            : ""
        }
        isPending={isDeleting}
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
