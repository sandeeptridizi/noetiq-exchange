"use client"

import { useState } from "react"
import { TbCheck, TbLink, TbPrinter } from "react-icons/tb"

const button =
  "inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 text-sm font-medium text-white/85 backdrop-blur transition-colors hover:bg-white/12 hover:text-white"

/** Print and copy-link buttons in a content page's header. */
export function PageActions() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split("#")[0])
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard blocked (an insecure origin or a denied permission): nothing to undo.
    }
  }
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button type="button" className={button} onClick={() => window.print()}>
        <TbPrinter className="size-4" />
        Print
      </button>
      <button type="button" className={button} onClick={copy} aria-live="polite">
        {copied ? <TbCheck className="size-4 text-brand-ink" /> : <TbLink className="size-4" />}
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  )
}
