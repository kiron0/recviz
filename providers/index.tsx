import { Analytics } from "@vercel/analytics/next"
import NextTopLoader from "nextjs-toploader"

import { Toaster } from "@/components/ui/sonner"
import { AppErrorBoundary } from "@/components/app-error-boundary"

import { ThemeProvider } from "./theme-provider"

export function Providers({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
      <AppErrorBoundary>
        <main>{children}</main>
        <Toaster richColors position="top-right" />
        <NextTopLoader showForHashAnchor={false} />
        <Analytics />
      </AppErrorBoundary>
    </ThemeProvider>
  )
}
