import { Analytics } from "@vercel/analytics/next"
import NextTopLoader from "nextjs-toploader"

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
      <NextTopLoader showForHashAnchor={false} />
      <Analytics />
    </ThemeProvider>
  )
}
