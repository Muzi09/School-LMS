import { expect, test } from "vitest"
import { hasPermission, Permission } from "./permissions.js"

test("the same staff account gains and loses export according to its current grants", () => {
  const staff = { role: 2, permissions: [Permission.VIEW_TIMETABLE] }
  expect(hasPermission(staff, Permission.EXPORT_TIMETABLE)).toBe(false)
  expect(hasPermission({ ...staff, permissions: [...staff.permissions, Permission.EXPORT_TIMETABLE] }, Permission.EXPORT_TIMETABLE)).toBe(true)
  expect(hasPermission(staff, Permission.VIEW_STUDENT)).toBe(false)
  expect(hasPermission({}, Permission.MANAGE_SCHOOL)).toBe(false)
})
