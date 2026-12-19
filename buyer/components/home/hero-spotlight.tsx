"use client"

import { useEffect, useRef } from "react"

/**
 * A soft gold light that follows the pointer across the hero, brightening the
 * blueprint grid beneath it. Skipped on touch screens and for reduced motion.
 * Writes CSS variables directly, so moving the mouse never re-renders React.
 */
export function HeroSpotlight() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    const host = el?.closest("section")
    if (!el || !host) return
    if (
      window.matchMedia("(pointer: coarse)").matches ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return

    let frame = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = host.getBoundingClientRect()
        el.style.setProperty("--x", `${e.clientX - r.left}px`)
        el.style.setProperty("--y", `${e.clientY - r.top}px`)
        el.style.opacity = "1"
      })
    }
    const leave = () => {
      el.style.opacity = "0"
    }
    host.addEventListener("pointermove", move)
    host.addEventListener("pointerleave", leave)
    return () => {
      cancelAnimationFrame(frame)
      host.removeEventListener("pointermove", move)
      host.removeEventListener("pointerleave", leave)
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden
      className="absolute inset-0 opacity-0 transition-opacity duration-700"
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(520px circle at var(--x) var(--y), oklch(0.83 0.16 84 / 0.16), transparent 65%)",
        }}
      />
      {/* The grid, drawn brighter, shows only inside the light. */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(to right, oklch(0.83 0.16 84 / 0.35) 1px, transparent 1px), linear-gradient(to bottom, oklch(0.83 0.16 84 / 0.35) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage:
            "radial-gradient(260px circle at var(--x) var(--y), #000, transparent 70%)",
          WebkitMaskImage:
            "radial-gradient(260px circle at var(--x) var(--y), #000, transparent 70%)",
        }}
      />
    </div>
  )
}
