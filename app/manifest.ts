import type { MetadataRoute } from "next"

import { Config } from "@/config"

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/visualize",
    name: `${Config.title} - ${Config.tagLine}`,
    short_name: Config.title,
    description: Config.description,
    start_url: "/visualize",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "portrait-primary",
    theme_color: "#020817",
    background_color: "#020817",
    categories: ["productivity", "developer", "education"],
    lang: "en",
    dir: "ltr",
    icons: [
      {
        src: "/icon.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
    screenshots: [
      {
        src: Config.ogImage,
        sizes: "1200x630",
        type: "image/png",
        form_factor: "wide",
      },
    ],
    shortcuts: [
      {
        name: "Open Visualizer",
        short_name: "Visualizer",
        description: "Launch the interactive recursion visualization workspace.",
        url: "/visualize",
        icons: [
          {
            src: "/icon.svg",
            sizes: "192x192",
            type: "image/svg+xml",
          },
        ],
      },
      {
        name: "Home",
        short_name: "Home",
        description: `View the ${Config.title} overview and feature highlights.`,
        url: "/",
        icons: [
          {
            src: "/icon.svg",
            sizes: "192x192",
            type: "image/svg+xml",
          },
        ],
      },
    ],
    related_applications: [],
    prefer_related_applications: false,
  }
}

