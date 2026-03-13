import type { MetadataRoute } from "next"
import { Config } from "@/config"

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = Config.website as string
  const now = new Date()

  const routes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${baseUrl}/visualize`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/learn`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ]

  return routes
}
