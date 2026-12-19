"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"

import { cn } from "@/lib/utils"

/**
 * Cycles through `words` in place: the outgoing word lifts away, the next one
 * rises in, the slot eases to the new word's width and a gold swash draws
 * underneath. Screen readers and reduced-motion visitors get the first word only.
 */
export function RotatingWord({
  words,
  interval = 2800,
  className,
}: {
  words: string[]
  interval?: number
  className?: string
}) {
  const [index, setIndex] = useState(0)
  const [width, setWidth] = useState<number>()
  const items = useRef<(HTMLSpanElement | null)[]>([])

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const t = setInterval(
      () => setIndex((i) => (i + 1) % words.length),
      interval
    )
    return () => clearInterval(t)
  }, [words.length, interval])

  // Size the slot to the current word; re-measure when the font size changes with the viewport.
  useLayoutEffect(() => {
    const measure = () => setWidth(items.current[index]?.offsetWidth)
    measure()
    window.addEventListener("resize", measure)
    return () => window.removeEventListener("resize", measure)
  }, [index])

  const prev = (index - 1 + words.length) % words.length

  return (
    <span className={cn("relative inline-block align-bottom", className)}>
      <span className="sr-only">{words[0]}</span>
      <span
        aria-hidden
        className="relative inline-grid grid-cols-[100%] transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ width }}
      >
        {words.map((w, i) => (
          <span
            key={w}
            ref={(el) => {
              items.current[i] = el
            }}
            className={cn(
              "col-start-1 row-start-1 justify-self-center whitespace-nowrap transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
              i === index
                ? "blur-0 translate-y-0 opacity-100"
                : i === prev
                  ? "-translate-y-[55%] opacity-0 blur-sm"
                  : "translate-y-[55%] opacity-0 blur-sm"
            )}
          >
            {w}
          </span>
        ))}
      </span>
      {/* A hand-drawn gold swash; keyed on the word so it redraws with each one. */}
      <svg
        key={index}
        aria-hidden
        viewBox="0 0 200 12"
        preserveAspectRatio="none"
        className="pointer-events-none absolute -bottom-1 left-0 h-[0.18em] w-full overflow-visible sm:-bottom-1.5"
      >
        <path
          d="M2 9 C 50 2, 120 2, 198 6"
          pathLength={1}
          fill="none"
          stroke="url(#swash)"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="motion-safe:animate-draw"
        />
        <defs>
          <linearGradient id="swash" x1="0" x2="1">
            <stop offset="0" stopColor="oklch(0.93 0.11 95)" />
            <stop offset="0.5" stopColor="oklch(0.83 0.16 84)" />
            <stop offset="1" stopColor="oklch(0.72 0.16 66)" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  )
}
