const title = "RecViz"
const tagLine = "Interactive Recursion Visualization"

const siteConfig = {
  title,
  tagLine,
  description:
    "Understand recursive algorithms with live call stacks, recursion trees, and interactive controls.",
  keywords: [
    "recursion visualizer",
    "recursive algorithms",
    "call stack visualization",
    "recursion tree",
    "algorithm education",
    "interactive visualization",
    "web development project",
  ],
  author: {
    name: "Toufiq Hasan Kiron",
    website: "https://kiron.dev",
  },
  website: "https://recviz.kiron.dev",
  ogImage: "/root.png",
  keys: {
    storageKey: `${title.toLowerCase().replace(" ", "-")}-state`,
    installPrompt: `${title.toLowerCase().replace(" ", "-")}-install-prompt`,
    onboarding: `${title.toLowerCase().replace(" ", "-")}-onboarding`,
    shareParam: "rec",
    hideDuration: 3 * 24 * 60 * 60 * 1000, // 3 days
    customCode: `${title.toLowerCase().replace(" ", "-")}-custom-code`,
    customParams: `${title.toLowerCase().replace(" ", "-")}-custom-params`,
    customDrafts: `${title.toLowerCase().replace(" ", "-")}-custom-drafts-v1`,
  },
}

export const Config = siteConfig
