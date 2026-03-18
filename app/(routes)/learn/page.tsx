import type { Metadata } from "next"
import { Config } from "@/config"

import { Learn } from "@/components/learn"

export const metadata: Metadata = {
  title: "Learn Recursion",
  description:
    "Examples, common mistakes, and best practices for understanding recursive algorithms with RecViz.",
  alternates: {
    canonical: `${Config.website}/learn`,
  },
}

export default function Page() {
  return <Learn />
}
