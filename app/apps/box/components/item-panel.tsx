"use client"

/* Side panel that edits one item, including its box. Each change saves at once. */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { FunctionArgs } from "convex/server"
import { PackageIcon, PackageOpenIcon, PlusIcon } from "lucide-react"
import React from "react"
import AttachmentField from "@/components/attachments/attachment-field"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Toggle } from "@/components/ui/toggle"
import { useCommitOnBlur } from "@/hooks/use-commit-on-blur"
import { toast } from "@/lib/toast"
import { MAX_TAG_LENGTH, MAX_TAGS } from "@/types/box"
import DeleteDialog from "../../components/delete-dialog"
import NameInput from "../../components/name-input"
import PanelHeader from "../../components/panel-header"
import type { BoxSummary, Item, ItemScope, Tag } from "../types"

type ItemPatch = Omit<FunctionArgs<typeof api.boxItems.update>, "id">

/* A select value cannot be null, so this value stands for no box */
const UNBOXED = "unboxed"

type Props = {
  item: Item
  boxes: BoxSummary[]
  tags: Tag[]
  /* The list in the middle. A move out of it closes the panel, so a toast confirms the move. */
  scope: ItemScope
  onClose: () => void
  onDeleted: () => void
}

export default function ItemPanel({
  item,
  boxes,
  tags: allTags,
  scope,
  onClose,
  onDeleted,
}: Props) {
  const id = React.useId()
  const [isDeleteOpen, setIsDeleteOpen] = React.useState(false)
  const [isAddingTag, setIsAddingTag] = React.useState(false)

  const updateItem = useConvexMutation(api.boxItems.update)
  const {
    mutate: save,
    isPending: isSaving,
    variables,
  } = useMutation({
    mutationFn: (patch: ItemPatch) => updateItem({ id: item._id, ...patch }),
    onSuccess: (_, patch) => {
      if (patch.boxId === undefined || scope === "all") return
      if ((patch.boxId ?? UNBOXED) === scope) return
      toast.success(`Moved “${item.name}” to ${boxName(patch.boxId)}`)
    },
    onError: (error) => toast.error(error.message),
  })

  const { mutateAsync: createTag } = useMutation({
    mutationFn: useConvexMutation(api.boxTags.create),
    onError: (error) => toast.error(error.message),
  })

  const { mutate: remove, isPending: isDeleting } = useMutation({
    mutationFn: useConvexMutation(api.boxItems.remove),
    onSuccess: () => {
      setIsDeleteOpen(false)
      onDeleted()
    },
    onError: (error) => toast.error(error.message),
  })

  /* Show the new tags at once. The live query catches up a moment later. */
  const tagIds = isSaving && variables?.tagIds ? variables.tagIds : item.tagIds
  const boxId =
    isSaving && variables?.boxId !== undefined
      ? variables.boxId
      : (item.boxId ?? null)

  const tags = [...allTags].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
  )
  const boxOptions = [
    { value: UNBOXED, label: "Unboxed" },
    ...boxes.map((entry) => ({ value: entry._id, label: entry.name })),
  ]

  function boxName(id: Id<"boxes"> | null) {
    return id
      ? (boxes.find((entry) => entry._id === id)?.name ?? "")
      : "Unboxed"
  }

  const nameField = useCommitOnBlur(item.name, (next) => {
    const name = next.trim()
    if (!name || name === item.name) return false
    save({ name })
  })

  function toggleTag(tagId: Id<"boxTags">, pressed: boolean) {
    save({
      tagIds: pressed
        ? [...tagIds, tagId]
        : tagIds.filter((existing) => existing !== tagId),
    })
  }

  async function addTag(name: string) {
    let tagId: Id<"boxTags">
    try {
      tagId = await createTag({ name })
    } catch {
      /* onError of the mutation shows the toast */
      return
    }
    save({ tagIds: [...tagIds, tagId] })
  }

  return (
    <div className="flex flex-col gap-6 p-4 md:p-6">
      <PanelHeader
        title={boxName(item.boxId ?? null)}
        deleteLabel="Delete item"
        onDelete={() => setIsDeleteOpen(true)}
        onClose={onClose}
      />

      <div>
        <label htmlFor={`${id}-name`} className="sr-only">
          Item name
        </label>
        <textarea
          id={`${id}-name`}
          rows={1}
          {...nameField}
          className="-mx-2.5 field-sizing-content w-[calc(100%+1.25rem)] resize-none rounded-md bg-transparent px-2.5 py-1.5 text-xl leading-snug font-medium outline-none hover:bg-button-ghost-hover focus-visible:bg-input focus-visible:ring-1 focus-visible:ring-ring active:bg-button-ghost-hover"
        />
      </div>

      <dl className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-x-4 gap-y-6">
        <dt className="pt-1.5 text-sm text-muted-foreground">
          <label htmlFor={`${id}-box`}>Box</label>
        </dt>
        <dd>
          <Select
            items={boxOptions}
            value={boxId ?? UNBOXED}
            onValueChange={(next) => {
              if (!next) return
              const nextId = next === UNBOXED ? null : (next as Id<"boxes">)
              if (nextId !== boxId) save({ boxId: nextId })
            }}
          >
            <SelectTrigger id={`${id}-box`} className="w-full max-w-64">
              {boxId ? <PackageIcon /> : <PackageOpenIcon />}
              <SelectValue className="truncate" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={UNBOXED}>Unboxed</SelectItem>
              </SelectGroup>
              {boxes.length > 0 ? <SelectSeparator /> : null}
              <SelectGroup>
                {boxes.map((entry) => (
                  <SelectItem key={entry._id} value={entry._id}>
                    {entry.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </dd>

        <dt className="pt-1 text-sm text-muted-foreground">Picture</dt>
        <dd>
          <AttachmentField
            files={item.pictureFile ? [item.pictureFile] : []}
            max={1}
            accept="image/*"
            label="Picture"
            allowLinks
            onSave={([picture]) => save({ picture: picture ?? null })}
          />
        </dd>

        <dt className="pt-1.5 text-sm text-muted-foreground">Tags</dt>
        <dd
          role="group"
          aria-label="Tags"
          className="flex flex-wrap items-center gap-1.5"
        >
          {tags.map((tag) => (
            <Toggle
              key={tag._id}
              variant="outline"
              size="sm"
              pressed={tagIds.includes(tag._id)}
              onPressedChange={(pressed) => toggleTag(tag._id, pressed)}
              className="rounded-full"
            >
              {tag.name}
            </Toggle>
          ))}
          {isAddingTag ? (
            <NameInput
              label="New tag name"
              placeholder="Tag name"
              maxLength={MAX_TAG_LENGTH}
              onSubmit={(name) => void addTag(name)}
              onClose={() => setIsAddingTag(false)}
              className="h-7 w-36"
            />
          ) : (
            <Button
              variant="ghost"
              size="sm"
              disabled={tags.length >= MAX_TAGS}
              onClick={() => setIsAddingTag(true)}
              className="text-muted-foreground"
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
        title="Delete this item?"
        description={`“${item.name}” will be deleted. You cannot undo this.`}
        isPending={isDeleting}
        onConfirm={() => remove({ id: item._id })}
      />
    </div>
  )
}
