import { Link } from "react-router"

import { cn } from "@/lib/utils"

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden>
      <path d="M4 36 L15 16 L21 27 Z" fill="currentColor" opacity="0.35" />
      <path d="M19 36 L28 20 L37 36 Z" fill="currentColor" opacity="0.55" />
      <path
        d="M6 33 L17 21 L22 27 L33 10"
        fill="none"
        stroke="var(--brand)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M27 8.5 L35.5 7 L34 15.5 Z" fill="var(--brand)" />
    </svg>
  )
}

export function Logo({
  className,
  inverted = false,
  to = "/",
  tag,
}: {
  className?: string
  inverted?: boolean
  to?: string
  tag?: string
}) {
  return (
    <Link
      to={to}
      className={cn(
        "flex items-center gap-2",
        inverted ? "text-white" : "text-primary dark:text-foreground",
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
      {tag && (
        <span className="ml-1 rounded-md bg-brand/12 px-1.5 py-0.5 text-[0.65rem] font-bold tracking-wide text-brand uppercase">
          {tag}
        </span>
      )}
    </Link>
  )
}
