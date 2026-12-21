// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import apiClient, { ApiError } from "@/api/client"
import { PublishTimetableModal } from "../PublishTimetableModal"

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function review(currentVersion, publishedVersion) {
  return {
    current_version: currentVersion,
    next_version: currentVersion + 1,
    published_version: publishedVersion,
    can_publish: currentVersion !== publishedVersion,
    conflict_count: 0,
    affected_teachers: [],
  }
}

function renderReview() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onPublished = vi.fn()
  render(
    <QueryClientProvider client={queryClient}>
      <PublishTimetableModal isOpen timetable={{ id: "tt", name: "Draft" }} onPublished={onPublished} onClose={vi.fn()} />
    </QueryClientProvider>
  )
  return onPublished
}

async function confirmPublish() {
  const button = await screen.findByRole("button", { name: "Publish & Notify Faculty" })
  await waitFor(() => expect(button.disabled).toBe(false))
  fireEvent.click(button)
}

it("confirms a publication after a lost response without posting again", async () => {
  vi.spyOn(apiClient, "get")
    .mockResolvedValueOnce(review(20, 18))
    .mockResolvedValueOnce(review(21, 21))
  const publish = vi.spyOn(apiClient, "post").mockRejectedValue(new ApiError("Timed out", undefined, undefined))
  const onPublished = renderReview()

  await confirmPublish()
  await waitFor(() => expect(onPublished).toHaveBeenCalledOnce())
  expect(publish).toHaveBeenCalledOnce()
  expect((await screen.findByRole("button", { name: "Already Published" })).disabled).toBe(true)
})

it("keeps a newer draft available when the earlier version was published", async () => {
  vi.spyOn(apiClient, "get")
    .mockResolvedValueOnce(review(20, 18))
    .mockResolvedValue(review(22, 21))
  const publish = vi.spyOn(apiClient, "post")
    .mockRejectedValueOnce(new ApiError("Timed out", undefined, undefined))
    .mockResolvedValueOnce({ version: 23 })
  const onPublished = renderReview()

  await confirmPublish()
  await screen.findByText("v23")
  expect(onPublished).not.toHaveBeenCalled()
  await confirmPublish()
  await waitFor(() => expect(onPublished).toHaveBeenCalledOnce())
  expect(publish.mock.calls.map(([, , config]) => config.params.expected_version)).toEqual([20, 22])
})

it("requires a status check before another POST when the first check also fails", async () => {
  vi.spyOn(apiClient, "get")
    .mockResolvedValueOnce(review(20, 18))
    .mockRejectedValueOnce(new ApiError("Unavailable", 503, undefined))
    .mockResolvedValueOnce(review(21, 21))
  const publish = vi.spyOn(apiClient, "post").mockRejectedValue(new ApiError("Timed out", undefined, undefined))
  const onPublished = renderReview()

  await confirmPublish()
  const check = await screen.findByRole("button", { name: "Check publication status" })
  expect(screen.queryByRole("button", { name: "Publish & Notify Faculty" })).toBeNull()
  fireEvent.click(check)
  await waitFor(() => expect(onPublished).toHaveBeenCalledOnce())
  expect(publish).toHaveBeenCalledOnce()
})
