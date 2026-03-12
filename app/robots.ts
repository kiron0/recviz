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
    host: Config.contact.website,
    sitemap: `${Config.contact.website}/sitemap.xml`,
  }
}

