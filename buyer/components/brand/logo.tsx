import Link from "next/link"

import { cn } from "@/lib/utils"

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden>
      <path d="M4 36 L15 16 L21 27 Z" fill="currentColor" opacity="0.35" />
      <path d="M19 36 L28 20 L37 36 Z" fill="currentColor" opacity="0.55" />
      <path
        d="M6 33 L17 21 L22 27 L33 10"
        fill="none"
        stroke="var(--logo-accent)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M27 8.5 L35.5 7 L34 15.5 Z" fill="var(--logo-accent)" />
    </svg>
  )
}

export function Logo({
  className,
  inverted = false,
}: {
  className?: string
  inverted?: boolean
}) {
  return (
    <Link
      href="/"
      className={cn(
        "flex items-center gap-2",
        // Brand navy, not `primary`: the UI ink is onyx, the logo keeps its colour.
        inverted ? "text-white" : "text-navy dark:text-foreground",
        className
      )}
    >
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="font-heading text-lg font-extrabold tracking-tight">NOETIQ</span>
        <span
          className={cn(
            "text-[0.6rem] font-semibold tracking-[0.3em]",
            inverted ? "text-white/70" : "text-muted-foreground"
          )}
        >
          EXCHANGE
        </span>
      </span>
    </Link>
  )
}
