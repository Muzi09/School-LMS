// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { AddWingDialog, DeleteWingDialog, ManageWingClassesDialog, SubjectDialog } from "./Dialogs"

Element.prototype.scrollIntoView = vi.fn()

afterEach(cleanup)

const classes = [
  { id: "a", name: "Grade 6" },
  { id: "b", name: "Grade 7" },
  { id: "c", name: "Grade 8" },
]
const primary = { id: "primary", name: "Primary", class_ids: ["a", "b"] }
const senior = { id: "senior", name: "Senior", class_ids: ["c"] }

it("requires a class and confirms that moving all classes deletes the source wing", () => {
  const onAddWing = vi.fn()
  render(<AddWingDialog isOpen onClose={vi.fn()} classes={classes} wings={[primary, senior]} onAddWing={onAddWing} />)
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Middle" } })
  const create = screen.getByRole("button", { name: "Create Wing" })
  expect(create.disabled).toBe(true)

  fireEvent.click(screen.getByRole("button", { name: /Grade 6/ }))
  fireEvent.click(screen.getByRole("button", { name: /Grade 7/ }))
  expect(create.disabled).toBe(false)
  expect(screen.getByRole("status").textContent).toContain("delete the empty Primary wing")
  fireEvent.click(create)
  expect(onAddWing).toHaveBeenCalledExactlyOnceWith({ name: "Middle", class_ids: ["a", "b"] })
})

it("requires an explicit destination before deleting a wing with classes", () => {
  const onConfirm = vi.fn()
  render(<DeleteWingDialog isOpen onClose={vi.fn()} targetWing={primary}
    wings={[primary, senior]} onConfirm={onConfirm} />)

  const submit = screen.getByRole("button", { name: "Move Classes & Delete Wing" })
  expect(submit.disabled).toBe(true)
  fireEvent.click(screen.getByRole("button", { name: /Select destination wing/ }))
  fireEvent.click(screen.getByRole("option", { name: "Senior" }))
  fireEvent.click(submit)
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith("primary", "senior")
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
