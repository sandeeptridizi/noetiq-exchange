import type { Metadata } from "next"

import { ContactForm } from "@/components/content/contact-form"
import { Markdown } from "@/components/content/markdown"
import { getPage } from "@/lib/api"

export const metadata: Metadata = {
  title: "Contact us",
  description: "Ask NOETIQ Exchange about listings, advertising, partnerships or your account.",
}

type Props = { searchParams: Promise<{ type?: string | string[] }> }

export default async function ContactPage({ searchParams }: Props) {
  const { type } = await searchParams
  // A published page with the address "contact" supplies the introduction (office, hours and so on).
  const intro = await getPage("contact").catch(() => undefined)

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="text-3xl font-bold">{intro?.title ?? "Contact us"}</h1>
      <div className="mt-3 text-muted-foreground">
        {intro ? <Markdown>{intro.body}</Markdown> : <p>Send us a message and our team will reply by email.</p>}
      </div>
      <div className="mt-8 rounded-2xl border bg-card p-5 sm:p-7">
        <ContactForm initialType={typeof type === "string" ? type : undefined} />
      </div>
    </div>
  )
}
