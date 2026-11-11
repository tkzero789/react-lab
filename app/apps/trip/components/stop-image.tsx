"use client"

/* Thumbnail of a stop, with a neutral tile when the stop has no image */

import { ImageOffIcon, MapPinIcon } from "lucide-react"
import FileImage from "@/components/attachments/file-image"
import { cn } from "@/lib/utils"
import type { Stop } from "../types"

export default function StopImage({
  file,
  sizes,
  className,
  iconClassName = "size-6",
}: {
  file: Stop["thumbnailFile"]
  sizes: string
  className?: string
  iconClassName?: string
}) {
  /* A span, so the image can sit inside a button */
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
        <MapPinIcon className={iconClassName} strokeWidth={1.75} aria-hidden />
      )}
    </span>
  )
}
