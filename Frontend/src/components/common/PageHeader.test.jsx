// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import { PageHeader } from "./PageHeader"

afterEach(cleanup)

it("keeps the title separate from context and preserves staff actions", () => {
  const refresh = vi.fn()
  const create = vi.fn()
  render(<PageHeader title="Manage Staff" context={<span>Active</span>}
    onRefresh={refresh} onCreate={create} createLabel="Create Staff" />)
  expect(screen.getByRole("heading", { level: 1, name: "Manage Staff" })).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }))
  fireEvent.click(screen.getByRole("button", { name: "Create Staff" }))
  expect(refresh).toHaveBeenCalledOnce()
  expect(create).toHaveBeenCalledOnce()
})
