import type { Metadata } from "next"
import { Geist_Mono, Inter, Plus_Jakarta_Sans } from "next/font/google"

import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/toast"
import { TooltipProvider } from "@/components/ui/tooltip"
import { EMPTY_META, getMeta } from "@/lib/api"
import { MetaProvider } from "@/lib/meta"
import { cn } from "@/lib/utils"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading-face",
  weight: ["500", "600", "700", "800"],
})

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: {
    default: "NOETIQ Exchange | Commercial Property for Sale, Lease & Rent",
    template: "%s | NOETIQ Exchange",
  },
  description:
    "Discover verified office spaces, retail shops, warehouses, land and pre-leased commercial investments across India. Shortlist, compare and enquire in one place.",
}

// Gold palette for the public site; off unless explicitly "true".
const GOLD_THEME = process.env.NEXT_PUBLIC_GOLD_THEME === "true"

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Menus and filters still render (empty) if the API is unreachable.
  const meta = await getMeta().catch(() => EMPTY_META)

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        inter.variable,
        jakarta.variable,
        "font-sans",
        GOLD_THEME && "theme-gold"
      )}
    >
      <body>
        <ThemeProvider defaultTheme="light">
          <TooltipProvider>
            <MetaProvider value={meta}>
              <Toaster>{children}</Toaster>
            </MetaProvider>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
