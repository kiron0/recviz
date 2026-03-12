import type { Metadata } from "next"
import { Space_Grotesk } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"

import { Config } from "@/config"
import { cn } from "@/lib/utils"
import { ThemeProvider } from "@/components/theme-provider"

import "@/styles/globals.css"

const space_grotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
})

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: {
      template: `%s | ${Config.title}`,
      absolute: `${Config.title} - ${Config.tagLine}`,
    },
    applicationName: Config.title,
    description: Config.description,
    metadataBase: new URL(Config.contact.website),
    keywords: Config.keywords.join(", "),
    authors: [{ name: Config.contact.name }],
    creator: Config.contact.name,
    publisher: Config.contact.name,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      type: "website",
      locale: "en_GB",
      url: Config.contact.website,
      title: Config.title,
      description: Config.description,
      siteName: Config.title,
      images: [
        {
          url: new URL(Config.ogImage, Config.contact.website),
          width: 1200,
          height: 630,
          alt: Config.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: Config.title,
      description: Config.description,
      images: [new URL(Config.ogImage, Config.contact.website)],
    },
    alternates: {
      canonical: Config.contact.website,
    },
    icons: {
      icon: [
        {
          url: "/icon.svg",
          type: "image/svg+xml",
        },
      ],
      apple: "/icon.svg",
    },
    manifest: "/manifest.webmanifest",
    category: "technology",
    classification: "Recursion Visualization Tool",
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={cn("antialiased", space_grotesk.className)}>
        <a
          href="#main-content"
          className="bg-background text-foreground focus:ring-ring sr-only fixed top-4 left-4 z-100 rounded-md border px-3 py-2 shadow-lg focus:not-sr-only focus:ring-2 focus:outline-none"
        >
          Skip to main content
        </a>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
