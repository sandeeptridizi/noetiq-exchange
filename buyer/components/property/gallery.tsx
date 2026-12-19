"use client"

import { useEffect, useRef, useState } from "react"
import { TbChevronLeft, TbChevronRight, TbLayoutGrid, TbX } from "react-icons/tb"

import { PropertyImage } from "@/components/property/property-image"
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

function NavButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? TbChevronLeft : TbChevronRight
  return (
    <button
      type="button"
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      onClick={onClick}
      className={cn(
        "absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none active:scale-95 sm:size-12",
        side === "left" ? "left-3 sm:left-5" : "right-3 sm:right-5"
      )}
    >
      <Icon className="size-5 sm:size-6" />
    </button>
  )
}

export function Gallery({
  images,
  title,
}: {
  images: string[]
  title: string
}) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(0)

  const show = (i: number) => {
    setIndex(i)
    setOpen(true)
  }
  const step = (d: number) =>
    setIndex((i) => (i + d + images.length) % images.length)

  const thumbs = images.slice(1, 5)
  const touchX = useRef<number | null>(null)
  const stripRef = useRef<HTMLDivElement>(null)

  // Arrow keys move between photos while the viewer is open.
  useEffect(() => {
    if (!open || images.length < 2) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") step(-1)
      if (e.key === "ArrowRight") step(1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, images.length])

  // Keep the current thumbnail in view.
  useEffect(() => {
    stripRef.current
      ?.querySelector<HTMLElement>("[data-active]")
      ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" })
  }, [index, open])

  return (
    <>
      {/* One large photo, then a row of up to four more; the last tile opens the rest. */}
      <div className="space-y-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => show(0)}
            className="group relative block h-64 w-full overflow-hidden rounded-3xl sm:h-[24rem] lg:h-[26rem]"
          >
            <PropertyImage
              src={images[0]}
              alt={title}
              eager
              className="size-full transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>
          <button
            type="button"
            onClick={() => show(0)}
            className="absolute bottom-4 left-4 z-10 inline-flex h-9 items-center gap-2 rounded-full bg-onyx/85 px-4 text-sm font-semibold text-white shadow-lg ring-1 ring-gold/40 backdrop-blur transition-colors hover:bg-onyx"
          >
            <TbLayoutGrid className="size-4 text-gold" /> View all {images.length} photos
          </button>
        </div>
        {thumbs.length > 0 && (
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${thumbs.length}, minmax(0, 1fr))` }}>
            {thumbs.map((src, i) => {
              const hidden = i === thumbs.length - 1 ? images.length - 1 - thumbs.length : 0
              return (
                <button
                  key={src + i}
                  type="button"
                  onClick={() => show(i + 1)}
                  className="group relative h-20 overflow-hidden rounded-2xl sm:h-28"
                >
                  <PropertyImage
                    src={src}
                    alt={`${title} photo ${i + 2}`}
                    className="size-full transition-transform duration-500 group-hover:scale-105"
                  />
                  {hidden > 0 && (
                    <span className="absolute inset-0 flex items-center justify-center bg-onyx/70 text-sm font-semibold text-gold sm:text-base">
                      +{hidden} more
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="inset-0! top-0! left-0! flex! h-svh! w-screen! max-w-none! translate-x-0! translate-y-0! flex-col gap-0! rounded-none! bg-neutral-950/[0.97]! p-0! text-white ring-0! sm:max-w-none!"
        >
          {/* Top bar */}
          <div className="flex shrink-0 items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
            <DialogTitle className="min-w-0 truncate text-sm font-semibold text-white sm:text-base">{title}</DialogTitle>
            <div className="flex shrink-0 items-center gap-3">
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tabular-nums text-white/90">
                {index + 1} / {images.length}
              </span>
              <DialogClose
                aria-label="Close gallery"
                className="flex size-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
              >
                <TbX className="size-5" />
              </DialogClose>
            </div>
          </div>

          {/* Stage: the photo always fits inside, never cropped */}
          <div
            className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20"
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX.current === null) return
              const dx = e.changedTouches[0].clientX - touchX.current
              if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1)
              touchX.current = null
            }}
          >
            <PropertyImage
              key={index}
              src={images[index]}
              alt={`${title} photo ${index + 1}`}
              eager
              className="max-h-full max-w-full rounded-xl object-contain! shadow-2xl animate-in fade-in-0 zoom-in-[0.98] duration-300 select-none"
            />
            {images.length > 1 && (
              <>
                <NavButton side="left" onClick={() => step(-1)} />
                <NavButton side="right" onClick={() => step(1)} />
              </>
            )}
          </div>

          {/* Thumbnails */}
          {images.length > 1 && (
            <div className="shrink-0 px-4 pt-3 pb-4 sm:pb-5">
              <div ref={stripRef} className="no-scrollbar mx-auto flex w-fit max-w-full gap-2 overflow-x-auto p-1">
                {images.map((src, i) => (
                  <button
                    key={src + i}
                    type="button"
                    data-active={i === index || undefined}
                    aria-label={`Show photo ${i + 1}`}
                    aria-current={i === index}
                    onClick={() => setIndex(i)}
                    className={cn(
                      "h-14 w-20 shrink-0 overflow-hidden rounded-lg ring-2 ring-offset-2 ring-offset-neutral-950 transition-all sm:h-16 sm:w-24",
                      i === index ? "opacity-100 ring-brand" : "opacity-45 ring-transparent hover:opacity-80"
                    )}
                  >
                    <PropertyImage src={src} alt="" className="size-full" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
