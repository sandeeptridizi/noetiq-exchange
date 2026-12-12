"use client"

import { useState } from "react"
import { TbChevronLeft, TbChevronRight, TbLayoutGrid } from "react-icons/tb"

import { PropertyImage } from "@/components/property/property-image"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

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

  return (
    <>
      <div className="relative">
        <div className="grid grid-cols-1 h-72 gap-2 overflow-hidden rounded-3xl sm:h-[26rem] sm:grid-cols-4 sm:grid-rows-2">
          <button
            type="button"
            onClick={() => show(0)}
            className="group relative overflow-hidden sm:col-span-3 sm:row-span-2"
          >
            <PropertyImage
              src={images[0]}
              alt={title}
              eager
              className="size-full transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </button>
          {images.slice(1, 3).map((src, i) => (
            <button
              key={src + i}
              type="button"
              onClick={() => show(i + 1)}
              className="group relative hidden overflow-hidden sm:block"
            >
              <PropertyImage
                src={src}
                alt={`${title} photo ${i + 2}`}
                className="size-full transition-transform duration-500 group-hover:scale-105"
              />
            </button>
          ))}
          {images.length < 3 && <div className="hidden bg-muted sm:block" />}
        </div>
        <button
          type="button"
          onClick={() => show(0)}
          className="absolute bottom-4 left-4 z-10 inline-flex h-9 items-center gap-2 rounded-full bg-white/95 px-4 text-sm font-semibold text-foreground shadow-lg backdrop-blur hover:bg-white dark:bg-black/70 dark:text-white"
        >
          <TbLayoutGrid className="size-4" /> View all {images.length} photos
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] gap-3 bg-navy p-3 text-white sm:max-w-5xl">
          <DialogTitle className="px-2 pt-1 pr-12 text-white">
            {title}
            <span className="ml-2 text-sm font-normal text-white/60">
              {index + 1} / {images.length}
            </span>
          </DialogTitle>
          <div className="relative overflow-hidden rounded-2xl">
            <PropertyImage
              src={images[index]}
              alt={`${title} photo ${index + 1}`}
              className="aspect-[16/10] w-full"
            />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() => step(-1)}
                  className="absolute top-1/2 left-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                >
                  <TbChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() => step(1)}
                  className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
                >
                  <TbChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {images.map((src, i) => (
              <button
                key={src + i}
                type="button"
                onClick={() => setIndex(i)}
                className={cn(
                  "h-16 w-24 shrink-0 overflow-hidden rounded-lg opacity-50 ring-2 ring-transparent transition",
                  i === index && "opacity-100 ring-brand"
                )}
              >
                <PropertyImage src={src} alt="" className="size-full" />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
