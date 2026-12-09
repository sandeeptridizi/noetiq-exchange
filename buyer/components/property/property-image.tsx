"use client"

import { useState } from "react"
import { Building2Icon } from "lucide-react"

import { cn } from "@/lib/utils"

/** Remote listing photo with a branded fallback when the image fails. */
export function PropertyImage({
  src,
  alt,
  className,
  eager = false,
}: {
  src?: string
  alt: string
  className?: string
  eager?: boolean
}) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "flex items-center justify-center bg-gradient-to-br from-primary/90 to-navy text-white/40",
          className
        )}
      >
        <Building2Icon className="size-10" />
      </div>
    )
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote CDN images; swap for next/image once the media domain is final
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
    />
  )
}
