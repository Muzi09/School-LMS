// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { AppLayout } from "./AppLayout"

vi.mock("react-router-dom", () => ({
  Outlet: () => <div>Chat content</div>,
  useLocation: () => ({ pathname: "/chat" }),
}))
vi.mock("@/components/ui/sidebar", () => ({
  SidebarProvider: ({ children }) => <div>{children}</div>,
  SidebarInset: ({ children, ...props }) => <div data-testid="chat-inset" {...props}>{children}</div>,
}))
vi.mock("@/components/layout/AppSidebar", () => ({ AppSidebar: () => null }))
vi.mock("@/components/layout/AppHeader", () => ({ AppHeader: () => null }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("keeps the mobile chat inside the visible viewport when the keyboard opens", () => {
  const viewport = new EventTarget()
  viewport.height = 800
  vi.stubGlobal("innerWidth", 390)
  vi.stubGlobal("visualViewport", viewport)

  render(<AppLayout />)
  expect(screen.getByTestId("chat-inset").style.height).toBe("800px")

  act(() => {
    viewport.height = 480
    viewport.dispatchEvent(new Event("resize"))
  })
  expect(screen.getByTestId("chat-inset").style.height).toBe("480px")

  act(() => {
    vi.stubGlobal("innerWidth", 1024)
    window.dispatchEvent(new Event("resize"))
  })
  expect(screen.getByTestId("chat-inset").style.height).toBe("")
})
