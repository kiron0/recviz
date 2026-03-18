"use client"

import * as React from "react"
import Link from "next/link"
import { Config } from "@/config"
import { ArrowUpRight } from "lucide-react"
import { motion, useScroll, useTransform } from "motion/react"

interface TreeNode {
  id: number
  label: string
  rx: number
  ry: number
  parent: number | null
}

interface Star {
  x: number
  y: number
  size: number
  alpha: number
}

const TREE: TreeNode[] = [
  { id: 0, label: "fn(4)", rx: 0.5, ry: 0.13, parent: null },
  { id: 1, label: "fn(3)", rx: 0.27, ry: 0.31, parent: 0 },
  { id: 2, label: "fn(2)", rx: 0.73, ry: 0.31, parent: 0 },
  { id: 3, label: "fn(2)", rx: 0.13, ry: 0.49, parent: 1 },
  { id: 4, label: "fn(1)", rx: 0.41, ry: 0.49, parent: 1 },
  { id: 5, label: "fn(1)", rx: 0.6, ry: 0.49, parent: 2 },
  { id: 6, label: "fn(0)", rx: 0.86, ry: 0.49, parent: 2 },
  { id: 7, label: "fn(1)", rx: 0.05, ry: 0.67, parent: 3 },
  { id: 8, label: "fn(0)", rx: 0.21, ry: 0.67, parent: 3 },
]

const DFS_ORDER = [0, 1, 3, 7, 8, 4, 2, 5, 6]
const STEP_DURATION_MS = 1400
const STARS_COUNT = 90

export function Hero() {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const animRef = React.useRef<number>(0)
  const sectionRef = React.useRef<HTMLElement>(null)
  const starsRef = React.useRef<Star[]>([])
  const starsLayoutRef = React.useRef({ width: 0, height: 0 })

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  })
  const bgY = useTransform(scrollYProgress, [0, 1], [0, 150])
  const textY = useTransform(scrollYProgress, [0, 1], [0, 80])
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0])

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")!

    const buildStars = (width: number, height: number): Star[] => {
      const stars: Star[] = []
      for (let i = 0; i < STARS_COUNT; i++) {
        stars.push({
          x: Math.random() * width,
          y: Math.random() * height,
          size: Math.random() * 1.8 + 0.7,
          alpha: 0.35 + Math.random() * 0.4,
        })
      }
      return stars
    }

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      const rect = canvas.getBoundingClientRect()
      canvas.width = rect.width * dpr
      canvas.height = rect.height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const width = Math.max(0, rect.width)
      const height = Math.max(0, rect.height)
      starsRef.current = buildStars(width, height)
      starsLayoutRef.current = { width, height }
    }
    resize()
    window.addEventListener("resize", resize)
    const startTime = performance.now()

    const draw = (now: number) => {
      const cw = canvas.offsetWidth
      const ch = canvas.offsetHeight
      if (cw === 0 || ch === 0) {
        animRef.current = requestAnimationFrame(draw)
        return
      }
      ctx.clearRect(0, 0, cw, ch)

      const styles = getComputedStyle(document.documentElement)
      const primaryRaw = styles.getPropertyValue("--primary").trim()
      const hslMatch = primaryRaw.match(/hsla?\(\s*([^)]+)\)/i)
      const oklchMatch = primaryRaw.match(/oklch\(\s*([^)]+)\)/i)

      const c = (alpha: number): string => {
        if (hslMatch) {
          const body = hslMatch[1].trim().replace(/\s*,\s*/g, ", ")
          return `hsla(${body}, ${alpha})`
        }
        if (oklchMatch) {
          const body = oklchMatch[1].trim()
          return `oklch(${body} / ${alpha})`
        }
        return `hsla(210, 70%, 50%, ${alpha})`
      }

      if (
        starsRef.current.length === 0 ||
        starsLayoutRef.current.width !== cw ||
        starsLayoutRef.current.height !== ch
      ) {
        starsRef.current = buildStars(cw, ch)
        starsLayoutRef.current = { width: cw, height: ch }
      }

      const elapsed = now - startTime
      const cyclePosition = elapsed / STEP_DURATION_MS
      const stepIdx = Math.floor(cyclePosition) % DFS_ORDER.length
      const rawProgress = cyclePosition - Math.floor(cyclePosition)
      const stepProgress = 0.5 - 0.5 * Math.cos(rawProgress * Math.PI)
      const activeId = DFS_ORDER[stepIdx]
      const visitedSet = new Set(DFS_ORDER.slice(0, stepIdx))
      const time = elapsed * 0.001

      const px = (node: TreeNode) => node.rx * cw
      const py = (node: TreeNode) => node.ry * ch

      const nodeR = Math.min(Math.max(cw * 0.022, 14), 22)
      const fontSize = Math.round(nodeR * 0.52)

      // Sky (Tailwind sky-500) dots
      for (const star of starsRef.current) {
        const twinkle =
          0.6 + 0.4 * Math.sin(time * 1.3 + star.x * 0.02 + star.y * 0.015)
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2)
        // Approximate sky-500: hsl(199, 89%, 48%)
        const alpha = Math.min(1, star.alpha * twinkle)
        ctx.fillStyle = `hsla(199, 89%, 48%, ${alpha})`
        ctx.fill()
      }

      for (const node of TREE) {
        if (node.parent === null) continue
        const par = TREE[node.parent]
        const ax = px(par),
          ay = py(par)
        const bx = px(node),
          by = py(node)

        const isActiveEdge = node.id === activeId
        const isVisited = visitedSet.has(node.id)
        const edgeAlpha = isActiveEdge
          ? 0.45 + stepProgress * 0.3
          : isVisited
            ? 0.22
            : 0.06

        const grad = ctx.createLinearGradient(ax, ay, bx, by)
        grad.addColorStop(0, c(edgeAlpha))
        grad.addColorStop(1, c(edgeAlpha * 0.55))
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(bx, by)
        ctx.strokeStyle = grad
        ctx.lineWidth = isActiveEdge ? 1.5 : 1
        ctx.stroke()
      }

      for (const node of TREE) {
        const x = px(node)
        const y = py(node)
        const isActive = node.id === activeId
        const isVisited = visitedSet.has(node.id)
        const pulse = 0.75 + Math.sin(time + node.id * 0.9) * 0.25

        if (isActive) {
          ctx.beginPath()
          ctx.arc(x, y, nodeR * 2.6, 0, Math.PI * 2)
          const glow = ctx.createRadialGradient(x, y, 0, x, y, nodeR * 2.6)
          glow.addColorStop(0, c(0.2 * pulse))
          glow.addColorStop(1, c(0))
          ctx.fillStyle = glow
          ctx.fill()
        }

        ctx.beginPath()
        ctx.arc(x, y, nodeR, 0, Math.PI * 2)
        ctx.fillStyle = c(isActive ? 0.18 * pulse : isVisited ? 0.07 : 0.03)
        ctx.fill()

        ctx.beginPath()
        ctx.arc(x, y, nodeR, 0, Math.PI * 2)
        ctx.strokeStyle = c(isActive ? 0.85 * pulse : isVisited ? 0.32 : 0.1)
        ctx.lineWidth = isActive ? 2 : 1
        ctx.stroke()

        ctx.fillStyle = c(isActive ? 0.95 : isVisited ? 0.38 : 0.12)
        ctx.font = `${isActive ? "bold " : ""}${fontSize}px monospace`
        ctx.textAlign = "center"
        ctx.textBaseline = "middle"
        ctx.fillText(node.label, x, y)
      }

      animRef.current = requestAnimationFrame(draw)
    }
    animRef.current = requestAnimationFrame(draw)

    return () => {
      window.removeEventListener("resize", resize)
      cancelAnimationFrame(animRef.current)
    }
  }, [])

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6"
    >
      <motion.canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        style={{ opacity: 0.65, y: bgY }}
      />
      <motion.div
        className="relative z-10 max-w-3xl px-4 text-center"
        initial={{ y: 60 }}
        animate={{ y: 0 }}
        transition={{ duration: 1, ease: [0.25, 0.4, 0.25, 1] }}
        style={{ y: textY, opacity }}
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{
            duration: 0.8,
            delay: 0.25,
            ease: [0.25, 0.4, 0.25, 1],
          }}
        >
          <motion.div
            initial={{ scale: 0.8, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="bg-primary/10 border-primary/20 text-primary mb-8 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-medium"
          >
            <span className="bg-primary h-1.5 w-1.5 animate-pulse rounded-full" />
            {Config.tagLine}
          </motion.div>
          <motion.h1
            className="from-foreground via-foreground to-muted-foreground mb-6 bg-linear-to-b bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl md:text-7xl"
            initial={{ y: 30 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.9, delay: 0.5 }}
          >
            Visualize Recursion,
            <br />
            <span className="text-primary">Step by Step</span>
          </motion.h1>
          <motion.p
            className="text-muted-foreground mx-auto max-w-xl text-base leading-relaxed sm:text-lg md:text-xl"
            initial={{ y: 20 }}
            animate={{ y: 0 }}
            transition={{ duration: 0.8, delay: 0.7 }}
          >
            Write any recursive function, execute it, and watch the full call
            tree unfold — with step-by-step animation, memoization toggles, and
            node-level inspection.
          </motion.p>
          <motion.div
            className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4"
            initial={{ y: 15 }}
            animate={{ y: 0 }}
            transition={{ delay: 0.9, duration: 0.7 }}
          >
            <Link
              href="/visualize"
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-center text-sm font-medium shadow-sm transition-all duration-200 hover:shadow-sm sm:w-auto"
            >
              Open Visualizer
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/learn"
              className="border-primary/40 hover:bg-primary hover:text-primary-foreground text-primary bg-background/60 inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-medium transition-colors duration-300 sm:w-auto"
            >
              Learn recursion
            </Link>
          </motion.div>
        </motion.div>
      </motion.div>
      <motion.div className="absolute bottom-20 z-10" style={{ opacity }}>
        <div className="border-primary/70 flex h-8 w-5 justify-center rounded-full border-2">
          <motion.div
            animate={{ y: [0, 6, 0] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="bg-primary/70 mt-1.5 h-2 w-1 rounded-full"
          />
        </div>
      </motion.div>
    </section>
  )
}
