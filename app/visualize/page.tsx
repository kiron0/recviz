import type { Metadata } from "next"

import { Config } from "@/config"
import { Visualizer } from "@/components/visualize"

export const metadata: Metadata = {
  title: `Visualizer | ${Config.title}`,
  description: Config.description,
  alternates: {
    canonical: "/visualize",
  },
  openGraph: {
    type: "website",
    url: `${Config.contact.website}/visualize`,
    title: `Visualizer | ${Config.title}`,
    description: Config.description,
    images: [{ url: Config.ogImage }],
  },
  twitter: {
    card: "summary_large_image",
    title: `Visualizer | ${Config.title}`,
    description: Config.description,
    images: [Config.ogImage],
  },
}

export default function Page() {
  return <Visualizer />
}
