import type { Metadata } from "next"
import { Space_Grotesk } from "next/font/google"
import { Config } from "@/config"
import { Providers } from "@/providers"

import { cn } from "@/lib/utils"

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
          width: 1920,
          height: 1080,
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
          url: "/favicon.ico",
        },
        {
          url: "/favicon-16x16.png",
          sizes: "16x16",
          type: "image/png",
        },
        {
          url: "/favicon-32x32.png",
          sizes: "32x32",
          type: "image/png",
        },
      ],
      shortcut: "/favicon.ico",
      apple: [
        {
          url: "/apple-touch-icon.png",
          sizes: "180x180",
          type: "image/png",
        },
      ],
      other: [
        {
          rel: "icon",
          url: "/android-chrome-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          rel: "icon",
          url: "/android-chrome-512x512.png",
          sizes: "512x512",
          type: "image/png",
        },
      ],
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
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
