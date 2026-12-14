import Link from "next/link"

export function ContentMissing({ title, href, label }: { title: string; href: string; label: string }) {
  return (
    <div className="container-page py-24 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-2 text-muted-foreground">It may have been moved or is no longer published.</p>
      <Link href={href} className="mt-6 inline-flex h-11 items-center rounded-full bg-brand px-6 font-semibold text-brand-foreground hover:bg-brand/90">
        {label}
      </Link>
    </div>
  )
}
