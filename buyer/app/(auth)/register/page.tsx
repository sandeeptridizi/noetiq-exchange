import type { Metadata } from "next"

import { RegisterForm } from "@/components/auth/register-form"
import { safeNext } from "@/lib/utils"

export const metadata: Metadata = { title: "Create account" }

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  return <RegisterForm next={safeNext(next, "/dashboard")} />
}
