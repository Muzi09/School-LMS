// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { AddWingDialog, ManageWingClassesDialog, SubjectDialog } from "./Dialogs"

afterEach(cleanup)

const classes = [
  { id: "a", name: "Grade 6" },
  { id: "b", name: "Grade 7" },
  { id: "c", name: "Grade 8" },
]
const primary = { id: "primary", name: "Primary", class_ids: ["a", "b"] }
const senior = { id: "senior", name: "Senior", class_ids: ["c"] }

it("requires a class and prevents emptying a source wing when creating a wing", () => {
  const onAddWing = vi.fn()
  render(<AddWingDialog isOpen onClose={vi.fn()} classes={classes} wings={[primary, senior]} onAddWing={onAddWing} />)
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Middle" } })
  const create = screen.getByRole("button", { name: "Create Wing" })
  expect(create.disabled).toBe(true)

  fireEvent.click(screen.getByRole("button", { name: /Grade 6/ }))
  fireEvent.click(screen.getByRole("button", { name: /Grade 7/ }))
  expect(create.disabled).toBe(true)
  expect(screen.getByRole("status").textContent).toBe("Primary must keep at least one class.")

  fireEvent.click(screen.getByRole("button", { name: /Grade 7/ }))
  fireEvent.click(create)
  expect(onAddWing).toHaveBeenCalledExactlyOnceWith({ name: "Middle", class_ids: ["a"] })
})

it("adds a class to an existing wing while keeping the destination assignments", () => {
  const onSaveWingClasses = vi.fn()
  render(<ManageWingClassesDialog isOpen onClose={vi.fn()} targetWing={senior}
    classes={classes} wings={[primary, senior]} onSaveWingClasses={onSaveWingClasses} />)

  expect(screen.getByRole("button", { name: /Grade 8/ }).disabled).toBe(true)
  fireEvent.click(screen.getByRole("button", { name: /Grade 6/ }))
  fireEvent.click(screen.getByRole("button", { name: "Save Classes" }))
  expect(onSaveWingClasses).toHaveBeenCalledExactlyOnceWith("senior", ["c", "a"])
})

it("opens the Subject dialog with a selectable class list", () => {
  render(<SubjectDialog isOpen onClose={vi.fn()} classes={classes} onSaveSubject={vi.fn()} />)
  expect(screen.getByRole("button", { name: /Grade 6/ }).disabled).toBe(false)
})
