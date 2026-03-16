import { ThemeProvider } from "@/providers/theme-provider"
import { Analytics } from "@vercel/analytics/next"
import NextTopLoader from "nextjs-toploader"

import { Toaster } from "@/components/ui/sonner"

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
      <Toaster />
      <NextTopLoader showForHashAnchor={false} />
      <Analytics />
    </ThemeProvider>
  )
}
