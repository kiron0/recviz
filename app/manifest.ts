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
        src: "/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
    screenshots: [
      {
        src: Config.ogImage,
        sizes: "1920x1080",
        type: "image/png",
        form_factor: "wide",
      },
    ],
    shortcuts: [
      {
        name: "Open Visualizer",
        short_name: "Visualizer",
        description:
          "Launch the interactive recursion visualization workspace.",
        url: "/visualize",
        icons: [
          {
            src: "/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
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
            src: "/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
      {
        name: "Learn Recursion",
        short_name: "Learn",
        description: "Read examples, common mistakes, and best practices.",
        url: "/learn",
        icons: [
          {
            src: "/android-chrome-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
      },
    ],
    related_applications: [],
    prefer_related_applications: false,
  }
}
