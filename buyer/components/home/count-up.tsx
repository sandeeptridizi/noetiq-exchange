"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Counts a stat such as "12,400+" or "₹4,200 Cr" up from zero when it scrolls
 * into view. Screen readers get the final value; reduced motion skips the count.
 */
export function CountUp({
  value,
  duration = 1800,
  className,
}: {
  value: string
  duration?: number
  className?: string
}) {
  const match = /^(\D*)([\d,]+)(.*)$/.exec(value)
  const prefix = match?.[1] ?? ""
  const target = match ? Number(match[2]!.replace(/,/g, "")) : 0
  const suffix = match?.[3] ?? ""

  const ref = useRef<HTMLSpanElement>(null)
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el || !match) return
    let frame = 0
    const io = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      io.disconnect()
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setCurrent(target)
        return
      }
      const start = performance.now()
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration)
        // Ease-out expo: quick start, a slow settle on the final figure.
        const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
        setCurrent(Math.round(target * eased))
        if (t < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(frame)
    }
    // `match` is derived from `value`; re-run only when the stat itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration])

  if (!match) return <span className={className}>{value}</span>

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="tabular-nums">
        {prefix}
        {current.toLocaleString("en-IN")}
        {suffix}
      </span>
    </span>
  )
}
