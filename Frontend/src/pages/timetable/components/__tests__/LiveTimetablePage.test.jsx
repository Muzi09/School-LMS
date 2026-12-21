// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { LiveBoardView } from "../LiveTimetablePage"

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.useRealTimers()
})

function showBoard(mixed = false, stale = false) {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-11-23T05:22:00Z"))
  const day = "MONDAY"
  const setups = ["10:30", "10:45"].map((start_time, i) => ({
    id: String(i), name: "Bell " + i, schedules: [{ id: "regular", days: [day], periods: [
      { id: "p", label: "P3", start_time, end_time: "11:15" },
    ] }],
  }))
  const sections = ["Science and Technology", "Commerce"].map((name, id) => ({
    name, id, class_name: "Class 12", setup_id: mixed ? String(id) : "0",
  }))
  render(<LiveBoardView stale={stale} data={{
    active: true, published: true, setups, teachers: [],
    wings: [{ id: "w", name: "Senior", sections }],
    lessons: [{ day, section_id: 0, period_id: "p", subject: "Physics", teacher: "Sam", room: "Lab" }],
  }}/>)
}

it("distinguishes cached availability after a refresh failure", () => {
  showBoard(false, true)
  expect(screen.getByText("Last loaded")).toBeTruthy()
  expect(screen.queryByText(/Free now/)).toBeNull()
  expect(screen.getByText(/Free in saved schedule/)).toBeTruthy()
})

it("keeps full section names, shares identical times and reports filtered counts", () => {
  showBoard()
  expect(screen.getByText("12 Science and Technology")).toBeTruthy()
  expect(screen.getAllByRole("button", {name:"P3 · 10:30–11:15"})).toHaveLength(1)
  expect(screen.getByText("Unassigned")).toBeTruthy()
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Lab" } })
  expect(screen.getByText("1 of 2 sections")).toBeTruthy()
  expect(screen.queryByText("Unassigned")).toBeNull()
})

it("keeps different bell times per row and respects the readable zoom floor", () => {
  showBoard(true)
  expect(screen.getByRole("button", {name:"P3 · 10:30–11:15"})).toBeTruthy()
  expect(screen.getByRole("button", {name:"P3 · 10:45–11:15"})).toBeTruthy()
  const out = screen.getByRole("button", { name: "Zoom out" })
  expect(out.hasAttribute("disabled")).toBe(true)
  fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
  fireEvent.click(screen.getByText("110%"))
  expect(out.hasAttribute("disabled")).toBe(true)
})


it("splits one wing by schedule, highlights its tab and retains preview across views", () => {
  showBoard(true)
  expect(screen.queryByRole("button", {name:"View"})).toBeNull()
  expect(screen.queryByRole("button", {name:"Sun"})).toBeNull()
  fireEvent.click(screen.getByRole("button",{name:"Wing View"}))
  expect(screen.getAllByRole("article")).toHaveLength(2)
  fireEvent.click(screen.getByRole("tab",{name:"Bell 1"}))
  fireEvent.click(screen.getByRole("button",{name:"P3 · 10:45–11:15"}))
  fireEvent.click(screen.getByRole("button",{name:"Card View"}))
  expect(screen.getByText("Preview")).toBeTruthy()
  fireEvent.click(screen.getByRole("button",{name:"Return to live"}))
  expect(screen.getByText("Live")).toBeTruthy()
})
