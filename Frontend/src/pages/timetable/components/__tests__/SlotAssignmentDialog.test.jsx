// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import apiClient from "@/api/client"
import { SlotAssignmentDialog } from "../SlotAssignmentDialog"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it("shows a teacher booking conflict from the indexed timetable entries", () => {
  vi.spyOn(apiClient, "post").mockResolvedValue({ has_conflict: false })
  const teacher = { id: "teacher-1", name: "Sam Roy", is_academic: true }
  const period = { id: "period-1", period_number: 1, start_time: "09:00", end_time: "09:40" }
  const section = { id: "section-1", class_id: "class-1", class_name: "Class 6", name: "A" }
  const bookedSection = { id: "section-2", class_id: "class-2", class_name: "Class 7", name: "B" }
  const entry = {
    id: "entry-1", section_id: bookedSection.id, section: bookedSection,
    teacher_user_id: teacher.id, day_of_week: "MONDAY", period,
    subject: { id: "Science", name: "Science" },
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  render(
    <QueryClientProvider client={client}>
      <SlotAssignmentDialog isOpen onClose={() => {}} onAssign={() => {}}
        cellData={{ section, day: "MONDAY", period, timetableId: "tt" }}
        availableSubjects={[{ id: "Maths", name: "Maths", is_academic: true, teacher_id: teacher.id }]}
        eligibleTeachers={[teacher]} existingEntries={[entry]} allSections={[section, bookedSection]}
        setups={[]} periodMap={new Map([[period.id, period]])} />
    </QueryClientProvider>
  )

  fireEvent.click(screen.getByText("Maths"))
  expect(screen.getByText(/already teaching Science in Class 7 B/)).toBeTruthy()
  expect(screen.getByRole("button", { name: "Assign Slot" }).disabled).toBe(true)
})
