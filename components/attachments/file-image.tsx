"use client"

/* Image of an uploaded or a linked file, with a fallback when it does not load */

import Image, { type ImageProps } from "next/image"
import React from "react"

type Props = Omit<ImageProps, "src" | "unoptimized" | "onError"> & {
  src: string
  isLink: boolean
  fallback?: React.ReactNode
}

export default function FileImage({
  src,
  alt,
  isLink,
  fallback = null,
  ...props
}: Props) {
  /* Store the failed URL, so a new URL tries again without an effect */
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null)
  if (failedSrc === src) return fallback

  return (
    <Image
      src={src}
      alt={alt}
      /* The optimizer accepts only the hosts in next.config. A link can point to any host. */
      unoptimized={isLink}
      /* Some hosts block a request from another site by its referrer */
      referrerPolicy={isLink ? "no-referrer" : undefined}
      onError={() => setFailedSrc(src)}
      {...props}
    />
  )
}
