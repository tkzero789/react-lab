"use client"

/* Picture of a box or an item, with a neutral tile when it has no picture */

import { ImageOffIcon } from "lucide-react"
import type React from "react"
import FileImage from "@/components/attachments/file-image"
import { cn } from "@/lib/utils"
import type { PictureFile } from "../types"

export default function BoxPicture({
  file,
  icon: Icon,
  sizes,
  className,
  iconClassName = "size-6",
}: {
  file: PictureFile
  /* The tile shows this icon when there is no picture */
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  sizes: string
  className?: string
  iconClassName?: string
}) {
  /* A span, so the picture can sit inside a button */
  return (
    <span
      className={cn(
        "relative flex items-center justify-center overflow-hidden bg-muted text-muted-foreground",
        className
      )}
    >
      {file?.url ? (
        <FileImage
          src={file.url}
          isLink={file.kind === "link"}
          fallback={<ImageOffIcon className={iconClassName} aria-hidden />}
          alt=""
          fill
          sizes={sizes}
          className="object-cover"
        />
      ) : (
        <Icon className={iconClassName} strokeWidth={1.75} aria-hidden />
      )}
    </span>
  )
}
