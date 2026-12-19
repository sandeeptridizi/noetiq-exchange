"use client"

import { useEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

/**
 * Rises its content in once it scrolls into view (styles in globals.css).
 * With `stagger`, each direct child rises in turn instead, which suits grids.
 * Reduced-motion visitors see the content straight away.
 */
export function Reveal({
  as: Tag = "div",
  stagger = false,
  delay = 0,
  className,
  children,
}: {
  as?: "div" | "ol" | "ul" | "dl"
  stagger?: boolean
  /** Extra wait before the first item, in ms. */
  delay?: number
  className?: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setShown(true)
          io.disconnect()
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <Tag
      // One ref type covers every allowed tag.
      ref={ref as React.Ref<never>}
      data-shown={shown || undefined}
      style={
        delay
          ? ({ "--reveal-delay": `${delay}ms` } as React.CSSProperties)
          : undefined
      }
      className={cn(stagger ? "reveal-stagger" : "reveal", className)}
    >
      {children}
    </Tag>
  )
}
