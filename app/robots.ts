import type { MetadataRoute } from "next"
import { Config } from "@/config"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
      },
    ],
    host: Config.website,
    sitemap: `${Config.website}/sitemap.xml`,
  }
}
