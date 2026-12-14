"use client"

import { createContext, useContext } from "react"

import type { Meta } from "./types"

const MetaContext = createContext<Meta>({ categories: [], cities: [], projects: [], pages: [] })

/** Cities, categories and projects, fetched once in the root layout. */
export function MetaProvider({ value, children }: { value: Meta; children: React.ReactNode }) {
  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>
}

export function useMeta() {
  return useContext(MetaContext)
}
