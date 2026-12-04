"use client"

/* Left panel of the box app with the user's boxes and the new box field */

import { api } from "@/convex/_generated/api"
import { Id } from "@/convex/_generated/dataModel"
import { useConvexMutation } from "@convex-dev/react-query"
import { useMutation } from "@tanstack/react-query"
import { PackageIcon, PlusIcon } from "lucide-react"
import React from "react"
import { Button } from "@/components/ui/button"
import { toast } from "@/lib/toast"
import { MAX_BOXES, MAX_NAME_LENGTH } from "@/types/box"
import BoxPicture from "./box-picture"
import NameInput from "../../components/name-input"
import type { BoxSummary } from "../types"

type Props = {
  boxes: BoxSummary[]
  selectedId: Id<"boxes"> | null
  onSelect: (id: Id<"boxes">) => void
  /* The middle panel can also start a new box, so the parent owns this state */
  isCreating: boolean
  onCreatingChange: (isCreating: boolean) => void
}

export default function BoxNav({
  boxes,
  selectedId,
  onSelect,
  isCreating,
  onCreatingChange,
}: Props) {
  const newButtonRef = React.useRef<HTMLButtonElement>(null)

  const { mutate: createBox } = useMutation({
    mutationFn: useConvexMutation(api.boxes.create),
    onSuccess: (id: Id<"boxes">) => onSelect(id),
    onError: (error) => toast.error(error.message),
  })

  return (
    <nav aria-label="Boxes" className="flex flex-col gap-3 p-3">
      {isCreating ? (
        <NameInput
          label="New box name"
          placeholder="Box or suitcase name"
          maxLength={MAX_NAME_LENGTH}
          onSubmit={(name) => createBox({ name })}
          onClose={() => {
            onCreatingChange(false)
            /* Focus falls to the body when the input unmounts. Do not take it from a control the user clicked. */
            requestAnimationFrame(() => {
              if (document.activeElement === document.body) {
                newButtonRef.current?.focus()
              }
            })
          }}
        />
      ) : (
        <Button
          ref={newButtonRef}
          variant="outline"
          disabled={boxes.length >= MAX_BOXES}
          onClick={() => onCreatingChange(true)}
          className="w-full justify-start"
        >
          <PlusIcon data-icon="inline-start" />
          New box
        </Button>
      )}

      {boxes.length > 0 ? (
        <ul className="flex flex-col gap-0.5">
          {boxes.map((box) => {
            const isActive = box._id === selectedId
            return (
              <li key={box._id}>
                <Button
                  variant={isActive ? "muted" : "ghost"}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onSelect(box._id)}
                  className="h-auto w-full min-w-0 justify-start gap-2.5 py-1.5 pl-1.5 font-normal aria-[current=page]:font-medium"
                >
                  <BoxPicture
                    file={box.pictureFile}
                    icon={PackageIcon}
                    sizes="32px"
                    iconClassName="size-4"
                    className="size-8 shrink-0 rounded-sm"
                  />
                  <span className="truncate">{box.name}</span>
                </Button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="px-2 text-sm text-muted-foreground">
          Your boxes show here.
        </p>
      )}
    </nav>
  )
}
