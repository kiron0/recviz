import packageJson from "../package.json"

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
  contact: {
    name: "Toufiq Hasan Kiron",
    email: "hello@kiron.dev",
    website: "https://recviz.kiron.dev",
    github: "https://github.com/kiron0",
    linkedin: "https://linkedin.com/in/toufiq-hasan-kiron",
  },
  ogImage: "/root.png",
  keys: {
    storageKey: `${title.toLowerCase().replace(" ", "-")}-state-v1`,
    installPrompt: `${title.toLowerCase().replace(" ", "-")}-install-prompt`,
    onboarding: `${title.toLowerCase().replace(" ", "-")}-onboarding-v1`,
    shareParam: "rec",
    hideDuration: 3 * 24 * 60 * 60 * 1000, // 3 days
  },
}

export const Config = {
  ...siteConfig,
  version: packageJson.version,
}
