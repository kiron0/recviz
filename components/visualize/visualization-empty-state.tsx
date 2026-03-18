import { Config } from "@/config"
import { RefreshCw } from "lucide-react"

export function VisualizationEmptyState() {
  return (
    <div className="flex h-full items-center justify-center px-6 text-center">
      <div className="bg-card max-w-xl space-y-4 rounded-2xl border px-6 py-8 shadow-lg backdrop-blur">
        <div className="bg-muted mx-auto flex size-18 items-center justify-center rounded-3xl border shadow-sm backdrop-blur">
          <RefreshCw className="size-10" />
        </div>
        <div className="space-y-2">
          <div className="text-lg font-semibold">{Config.title}</div>
          <p className="text-sm">{Config.description}</p>
        </div>
        <p className="text-xs font-semibold tracking-[0.2em]">
          By{" "}
          <a
            href={Config.author.website}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline"
          >
            {Config.author.name}
          </a>
        </p>
      </div>
    </div>
  )
}
