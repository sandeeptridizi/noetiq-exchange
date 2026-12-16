"use client"

import { useState } from "react"
import Link from "next/link"
import { TbBellPlus } from "react-icons/tb"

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

export function SaveSearchButton({ filters }: { filters: SearchFilters }) {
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
        description: "Manage alerts from Saved searches in your dashboard.",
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
        className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-3.5 text-sm font-medium hover:bg-muted"
      >
        <TbBellPlus className="size-4 text-brand-ink" />
        <span className="hidden sm:inline">Save search & get alerts</span>
        <span className="sm:hidden">Save</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save this search</DialogTitle>
            <DialogDescription>
              We&apos;ll alert you when new properties match, or when prices drop.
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
              Log in or create a free account to save searches and receive alerts.
            </p>
          )}
          <DialogFooter>
            {user ? (
              <Button type="submit" form="save-search" disabled={saving || !name.trim()}>
                {saving ? "Saving…" : "Save search"}
              </Button>
            ) : (
              <Link
                href="/login?next=/search"
                className="inline-flex h-9 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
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
