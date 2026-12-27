// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { JumpToRail } from "../timetable/components/JumpToRail"
import { filterClasses } from "./filterClasses"
import { WingsBar } from "./WingsBar"

afterEach(cleanup)
const classes = [
  { id: "6", name: "Class 6", sections: [{ id:"east", name: "East", class_teacher: { name: "Anita Singh" },
    subjects: [{ name: "Languages", child_subjects: [{ id: "h", name: "Hindi", teacher: { name: "Dev Sharma" } }] }],
    room_overrides: { h: "Lab 2" } }] },
  { id: "7", name: "Class 7", sections: [] },
]

it("finds the complete class for teacher, split subject, section and room matches", () => {
  for (const term of ["  SHARMA ", "Anita", "Hindi", "East", "Lab 2", "Class 6 East"]) {
    expect(filterClasses(classes, term)).toEqual([classes[0]])
  }
  expect(filterClasses(classes, "absent")).toHaveLength(0)
  expect(filterClasses(classes, "")).toBe(classes)
})

it("selects a class and identifies the current one", () => {
  const select = vi.fn()
  const section=vi.fn()
  render(<JumpToRail classes={classes} activeClassId="6" onJumpToClass={select} onJumpToSection={section}/>)
  expect(screen.queryByText("Jump to")).toBeNull()
  fireEvent.keyDown(screen.getByRole("button",{name:"Class 6"}),{key:"ArrowUp"})
  fireEvent.click(screen.getByRole("button",{name:"East"}))
  expect(section).toHaveBeenCalledWith(classes[0],classes[0].sections[0])
  expect(screen.getByRole("button", {name:/Class 6/}).getAttribute("aria-pressed")).toBe("true")
  fireEvent.click(screen.getByRole("button", {name:/Class 7/}))
  expect(select).toHaveBeenCalledWith(classes[1])
})

it("keeps wing filters separate from setup and includes classes without a wing", () => {
  const select = vi.fn()
  const wing = {id:"one", name:"Middle", class_ids:["6"]}
  render(<WingsBar wings={[wing]} classes={classes} selectedWingId="one" onSelectWing={select}/>)
  expect(screen.queryByRole("button", {name:"Manage classes"})).toBeNull()
  fireEvent.click(screen.getByRole("button", {name:/No wing/}))
  expect(select).toHaveBeenCalledWith("unassigned")
})
