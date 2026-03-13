import type { Metadata } from "next"
import { Config } from "@/config"

import { Visualizer } from "@/components/visualize"

export const metadata: Metadata = {
  title: "Visualizer",
  description: Config.description,
  alternates: {
    canonical: "/visualize",
  },
  openGraph: {
    type: "website",
    url: `${Config.website}/visualize`,
    title: "Visualizer",
    description: Config.description,
    images: [{ url: new URL(Config.ogImage, Config.website) }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Visualizer",
    description: Config.description,
    images: [Config.ogImage],
  },
}

export default function Page() {
  return <Visualizer />
}
