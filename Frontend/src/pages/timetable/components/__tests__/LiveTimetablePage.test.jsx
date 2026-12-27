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
    active: true, published: true, version:130, setups, teachers: [],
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
  expect(screen.getByText("12 Science and Technology").closest(".liveTile").hasAttribute("title")).toBe(false)
  expect(screen.getByText(/10:52 AM IST/)).toBeTruthy()
  expect(screen.queryByText(/Version/)).toBeNull()
  expect(screen.getAllByRole("button", {name:"P3 · 10:30 AM–11:15 AM"})).toHaveLength(1)
  expect(screen.getByText("Unassigned")).toBeTruthy()
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Lab" } })
  expect(screen.getByText("1 of 2 sections")).toBeTruthy()
  expect(screen.queryByText("Unassigned")).toBeNull()
})

it("keeps different bell times per row and respects the readable zoom floor", () => {
  showBoard(true)
  expect(screen.getByRole("button", {name:"P3 · 10:30 AM–11:15 AM"})).toBeTruthy()
  fireEvent.click(screen.getByRole("tab",{name:"Bell 1"}))
  expect(screen.getByRole("button", {name:"P3 · 10:45 AM–11:15 AM"})).toBeTruthy()
  const out = screen.getByRole("button", { name: "Zoom out" })
  expect(out.hasAttribute("disabled")).toBe(true)
  fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
  fireEvent.click(screen.getByText("110%"))
  expect(out.hasAttribute("disabled")).toBe(true)
})


it("embeds the only timing name in the ruler without a redundant tab row", () => {
  showBoard()
  expect(screen.queryByRole("tablist")).toBeNull()
  expect(screen.getByRole("group", { name: "Bell 0" })).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "P3 · 10:30 AM–11:15 AM" }))
  expect(screen.getByText("Viewing")).toBeTruthy()
})

it("splits one wing by schedule, highlights its tab and retains preview across timings", () => {
  showBoard(true)
  expect(screen.queryByRole("button", {name:/Card View|Wing View|Arrange cards/})).toBeNull()
  expect(screen.queryByRole("button", {name:"Sun"})).toBeNull()
  expect(screen.getAllByRole("article")).toHaveLength(2)
  fireEvent.click(screen.getByRole("tab",{name:"Bell 1"}))
  fireEvent.click(screen.getByRole("button",{name:"P3 · 10:45 AM–11:15 AM"}))
  fireEvent.click(screen.getByRole("tab",{name:"Bell 0"}))
  expect(screen.getByText("Viewing")).toBeTruthy()
  fireEvent.click(screen.getByRole("button",{name:"Return to live"}))
  expect(screen.getByText("Live")).toBeTruthy()
})

it("shows free names directly during a break and opens the day's schedule",()=>{
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-11-23T05:22:00Z"))
  const day="MONDAY"
  render(<LiveBoardView data={{active:true,published:true,
    teachers:[{id:"t",name:"Anita Sharma",assigned_wing_ids:["w"]}],
    setups:[{id:"s",name:"Regular",schedules:[{id:"r",days:[day],periods:[
      {id:"p",label:"P1",start_time:"10:00",end_time:"10:40"},
      {id:"b",label:"Break",is_break:true,start_time:"10:40",end_time:"11:00"}
    ]}]}],
    wings:[{id:"w",name:"Primary",sections:[{id:"a",name:"A",class_name:"Class 1",setup_id:"s"}]}],
    lessons:[{day,section_id:"a",period_id:"p",teacher_id:"t",subject:"Science",room:"Lab"}]
  }}/>)
  expect(screen.getByRole("button",{name:"Anita Sharma"})).toBeTruthy()
  fireEvent.click(screen.getByRole("button",{name:"Anita Sharma"}))
  expect(screen.getByText(/10:00.*10:40.*Science.*Lab/)).toBeTruthy()
})

it("remembers collapsed panels and reveals matching lessons while searching",()=>{
  showBoard(true)
  fireEvent.click(screen.getByRole("button",{name:"Collapse Senior · Bell 0"}))
  expect(screen.queryByText("Physics")).toBeNull()
  expect(screen.getByText("Unassigned")).toBeTruthy()
  cleanup()
  showBoard(true)
  expect(screen.queryByText("Physics")).toBeNull()
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:"Physics"}})
  expect(screen.getByText("Physics")).toBeTruthy()
  fireEvent.change(screen.getByRole("searchbox"),{target:{value:""}})
  expect(screen.queryByText("Physics")).toBeNull()
  fireEvent.click(screen.getByRole("button",{name:"Expand Senior · Bell 0"}))
  expect(screen.getByText("Physics")).toBeTruthy()
})

it("hides both schedules of one wing and provides a way to restore them",()=>{
  showBoard(true)
  fireEvent.click(screen.getByRole("button",{name:"Arrange wings"}))
  fireEvent.click(screen.getByRole("button",{name:"Hide Senior"}))
  expect(screen.queryByText("Physics")).toBeNull()
  expect(screen.queryByText("Unassigned")).toBeNull()
  fireEvent.click(screen.getByRole("button",{name:"Reset layout"}))
  expect(screen.getByText("Physics")).toBeTruthy()
  expect(screen.getByText("Unassigned")).toBeTruthy()
})
