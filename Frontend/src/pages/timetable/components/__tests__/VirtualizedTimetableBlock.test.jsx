// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { act, cleanup, render, screen } from "@testing-library/react"
import { VirtualizedTimetableBlock } from "../VirtualizedTimetableBlock"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it("renders the first timetable immediately and keeps a focused timetable mounted", () => {
  const observers = new Map()
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback) { this.callback = callback }
    observe(node) { observers.set(node.id, this.callback) }
    disconnect() {}
  })
  render(<>
    <VirtualizedTimetableBlock id="first" eager estimatedHeight={300}>First</VirtualizedTimetableBlock>
    <VirtualizedTimetableBlock id="last" estimatedHeight={300}><button>Last</button></VirtualizedTimetableBlock>
  </>)
  expect(screen.getByText("First")).toBeTruthy()
  expect(screen.queryByText("Last")).toBeNull()
  const scroll = isIntersecting => act(() => observers.get("last")([{ isIntersecting }]))
  scroll(true)
  const button = screen.getByRole("button")
  act(() => button.focus())
  scroll(false)
  expect(document.activeElement).toBe(button)
  act(() => button.blur())
  expect(screen.queryByText("Last")).toBeNull()
})
