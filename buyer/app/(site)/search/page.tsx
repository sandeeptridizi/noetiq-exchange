import { Suspense } from "react"
import type { Metadata } from "next"

import { SearchView } from "@/components/search/search-view"

export const metadata: Metadata = {
  title: "Search commercial properties",
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="container-page py-16 text-muted-foreground">Loading properties…</div>}>
      <SearchView />
    </Suspense>
  )
}
