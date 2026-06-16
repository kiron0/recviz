import { Analytics } from "@vercel/analytics/next"
import NextTopLoader from "nextjs-toploader"

import { Toaster } from "@/components/ui/sonner"

import { ThemeProvider } from "./theme-provider"

export function Providers({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      <main>{children}</main>
      <Toaster richColors position="top-right" />
      <NextTopLoader showForHashAnchor={false} />
      <Analytics />
    </ThemeProvider>
  )
}
