"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import type { Monaco } from "@monaco-editor/react"
import type { editor } from "monaco-editor"
import { useTheme } from "next-themes"

import { cn } from "@/lib/utils"

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="border-border/40 text-muted-foreground bg-background flex h-48 items-center justify-center rounded-lg border text-sm">
      Loading editor…
    </div>
  ),
})

const BASE_MONACO_OPTIONS: editor.IStandaloneEditorConstructionOptions = {
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  fontSize: 13,
  lineNumbers: "off",
  tabSize: 2,
  wordWrap: "on",
  fontFamily:
    "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace",
  fontLigatures: true,
  automaticLayout: true,
  padding: { top: 14, bottom: 14 },
  overviewRulerLanes: 0,
  renderLineHighlight: "gutter",
  contextmenu: false,
  folding: false,
  glyphMargin: false,
  lineDecorationsWidth: 6,
  scrollbar: {
    verticalScrollbarSize: 6,
    horizontalScrollbarSize: 6,
  },
  bracketPairColorization: { enabled: true },
  guides: { bracketPairs: false, indentation: true },
}

function defineRecvizTheme(monaco: Monaco) {
  monaco.editor.defineTheme("recviz-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "7dd3fc", fontStyle: "italic" },
      { token: "string", foreground: "86efac" },
      { token: "number", foreground: "fcd34d" },
      { token: "comment", foreground: "4b5563", fontStyle: "italic" },
      { token: "identifier", foreground: "e2e8f0" },
    ],
    colors: {
      "editor.background": "#0d1117",
      "editor.foreground": "#e2e8f0",
      "editor.lineHighlightBackground": "#161b2230",
      "editor.selectionBackground": "#1d4ed860",
      "editorCursor.foreground": "#38bdf8",
      "editorLineNumber.foreground": "#374151",
      "editorLineNumber.activeForeground": "#7dd3fc",
      "editorIndentGuide.background1": "#1f2937",
      "editorIndentGuide.activeBackground1": "#374151",
      "editor.inactiveSelectionBackground": "#1d4ed830",
      "scrollbarSlider.background": "#1e293b80",
      "scrollbarSlider.hoverBackground": "#1e293bcc",
      "scrollbarSlider.activeBackground": "#334155cc",
    },
  })

  monaco.editor.defineTheme("recviz-light", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "1d4ed8", fontStyle: "italic" },
      { token: "string", foreground: "15803d" },
      { token: "number", foreground: "9a3412" },
      { token: "comment", foreground: "94a3b8", fontStyle: "italic" },
    ],
    colors: {
      "editor.background": "#f8fafc",
      "editor.lineHighlightBackground": "#f1f5f9",
      "editorCursor.foreground": "#0ea5e9",
      "editorLineNumber.foreground": "#cbd5e1",
      "editorLineNumber.activeForeground": "#0ea5e9",
      "editor.selectionBackground": "#bae6fd60",
    },
  })
}

interface MonacoCodeEditorProps {
  value: string
  onChange?: (value: string) => void
  height?: number | string
  language?: string
  ariaLabel?: string
  readOnly?: boolean
  className?: string
  options?: editor.IStandaloneEditorConstructionOptions
  onMount?: (editor: editor.IStandaloneCodeEditor, monaco: Monaco) => void
}

export function MonacoCodeEditor({
  value,
  onChange,
  height = 220,
  language = "javascript",
  ariaLabel = "Code editor",
  readOnly = false,
  className,
  options,
  onMount,
}: MonacoCodeEditorProps) {
  const { resolvedTheme } = useTheme()
  const monacoTheme = resolvedTheme === "light" ? "recviz-light" : "recviz-dark"

  const mergedOptions = React.useMemo(
    () => ({
      ...BASE_MONACO_OPTIONS,
      ariaLabel,
      readOnly,
      ...options,
    }),
    [ariaLabel, options, readOnly]
  )

  const handleMount = React.useCallback(
    (editorInstance: editor.IStandaloneCodeEditor, monaco: Monaco) => {
      defineRecvizTheme(monaco)
      monaco.editor.setTheme(monacoTheme)
      onMount?.(editorInstance, monaco)
    },
    [monacoTheme, onMount]
  )

  return (
    <div className={cn("overflow-hidden rounded-lg", className)}>
      <MonacoEditor
        height={height}
        defaultLanguage={language}
        language={language}
        value={value}
        theme={monacoTheme}
        options={mergedOptions}
        onChange={(nextValue) => onChange?.(nextValue ?? "")}
        onMount={handleMount}
      />
    </div>
  )
}
