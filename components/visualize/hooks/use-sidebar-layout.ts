"use client"

import * as React from "react"

export function useSidebarLayout(options: {
  isMobileViewport: boolean | undefined
  isDesktopViewport: boolean | undefined
}) {
  const { isMobileViewport, isDesktopViewport } = options
  const [activeMobilePanel, setActiveMobilePanel] = React.useState<
    "editor" | "options" | "insights" | null
  >(null)
  const [isTabletInsightsOpen, setIsTabletInsightsOpen] = React.useState(false)
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = React.useState(false)
  const [rightSidebarCollapsed, setRightSidebarCollapsed] =
    React.useState(false)

  const isTabletViewport =
    isMobileViewport === false && isDesktopViewport === false
  const visibleMobilePanel = isMobileViewport ? activeMobilePanel : null
  const visibleTabletInsightsOpen = isTabletViewport
    ? isTabletInsightsOpen
    : false

  return {
    activeMobilePanel,
    setActiveMobilePanel,
    isTabletInsightsOpen,
    setIsTabletInsightsOpen,
    leftSidebarCollapsed,
    setLeftSidebarCollapsed,
    rightSidebarCollapsed,
    setRightSidebarCollapsed,
    isTabletViewport,
    visibleMobilePanel,
    visibleTabletInsightsOpen,
  }
}
