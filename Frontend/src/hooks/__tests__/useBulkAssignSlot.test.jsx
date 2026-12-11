// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { act, cleanup, renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import apiClient from "@/api/client"
import { timetableKeys, useBulkAssignSlot } from "../useTimetable"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const assignment = {
  timetable_id: "tt",
  section_id: "sec",
  day_of_week: "MONDAY",
  period_id: "p1",
  scope: "SLOT",
  subject_id: null,
}

function mountAssignment() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const fetchTimetable = vi.fn(async () => ({ timetable: { id: "tt" }, wings: [], entries: [] }))
  const wrapper = ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  const { result } = renderHook(() => {
    useQuery({ queryKey: timetableKeys.classWise("tt", "wing"), queryFn: fetchTimetable, staleTime: Infinity })
    return useBulkAssignSlot()
  }, { wrapper })
  return { result, fetchTimetable }
}

it("refreshes the active class-wise timetable once after an assignment", async () => {
  vi.spyOn(apiClient, "post").mockResolvedValue({ success: true })
  const { result, fetchTimetable } = mountAssignment()
  await waitFor(() => expect(fetchTimetable).toHaveBeenCalledTimes(1))

  await act(async () => { await result.current.mutateAsync(assignment) })
  await waitFor(() => expect(fetchTimetable).toHaveBeenCalledTimes(2))
  expect(fetchTimetable).toHaveBeenCalledTimes(2)
})

it("reconciles the class-wise timetable when an assignment fails", async () => {
  vi.spyOn(apiClient, "post").mockRejectedValue(new Error("conflict"))
  const { result, fetchTimetable } = mountAssignment()
  await waitFor(() => expect(fetchTimetable).toHaveBeenCalledTimes(1))

  await act(async () => { await expect(result.current.mutateAsync(assignment)).rejects.toThrow("conflict") })
  await waitFor(() => expect(fetchTimetable).toHaveBeenCalledTimes(2))
  expect(fetchTimetable).toHaveBeenCalledTimes(2)
})
