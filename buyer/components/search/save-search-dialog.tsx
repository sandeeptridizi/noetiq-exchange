"use client"

import { useState } from "react"
import Link from "next/link"
import { TbBookmarkPlus } from "react-icons/tb"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/toast"
import { describeFilters } from "@/lib/api"
import { errorMessage } from "@/lib/http"
import { buyer, useBuyer } from "@/lib/store"
import type { SearchFilters } from "@/lib/types"
import { cn } from "@/lib/utils"

export function SaveSearchButton({ filters, inverted = false }: { filters: SearchFilters; inverted?: boolean }) {
  const { user } = useBuyer()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!name.trim() || saving) return
    setSaving(true)
    try {
      await buyer.saveSearch(name.trim(), filters)
      setOpen(false)
      toast.add({
        title: "Search saved",
        description: "Find it under Saved searches in your dashboard.",
        type: "success",
      })
    } catch (error) {
      toast.add({ title: "Couldn't save this search", description: errorMessage(error), type: "error" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setName(describeFilters(filters).replace(/^\w/, (c) => c.toUpperCase()))
          setOpen(true)
        }}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border text-sm font-medium transition-colors",
          inverted
            ? "h-10 border-gold/35 bg-white/5 px-4 text-white backdrop-blur-md hover:border-gold hover:bg-gold hover:text-gold-foreground [&>svg]:text-gold hover:[&>svg]:text-gold-foreground"
            : "h-9 bg-card px-3.5 hover:border-brand/50 hover:bg-brand-soft"
        )}
      >
        <TbBookmarkPlus className={cn("size-4 transition-colors", !inverted && "text-brand-ink")} />
        <span className="hidden sm:inline">Save search</span>
        <span className="sm:hidden">Save</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save this search</DialogTitle>
            <DialogDescription>
              Keep these filters so you can run this search again in one click.
            </DialogDescription>
          </DialogHeader>
          {user ? (
            <form
              id="save-search"
              onSubmit={(e) => {
                e.preventDefault()
                void save()
              }}
              className="space-y-2"
            >
              <label htmlFor="ss-name" className="text-sm font-medium">
                Name
              </label>
              <Input id="ss-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            </form>
          ) : (
            <p className="rounded-2xl bg-muted p-4 text-sm">
              Log in or create a free account to save searches.
            </p>
          )}
          <DialogFooter>
            {user ? (
              <Button type="submit" variant="gold" form="save-search" disabled={saving || !name.trim()}>
                {saving ? "Saving…" : "Save search"}
              </Button>
            ) : (
              <Link
                href="/login?next=/search"
                className="inline-flex h-9 items-center justify-center rounded-full bg-brand gilt px-4 text-sm font-semibold"
              >
                Log in to continue
              </Link>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
