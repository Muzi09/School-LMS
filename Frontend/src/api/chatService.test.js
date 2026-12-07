import { expect, it, vi } from "vitest"
import { apiClient } from "@/api/client"
import { chatService } from "./chatService"

vi.mock("@/api/client", () => ({ apiClient: { post: vi.fn() } }))

it("uses the backend participant and ownership request fields", async () => {
  await chatService.addParticipants("group-1", ["member-1"])
  expect(apiClient.post).toHaveBeenCalledWith(
    "chat/conversations/group-1/participants",
    { user_ids: ["member-1"] }
  )

  await chatService.leaveGroup("group-1", "owner-2")
  expect(apiClient.post).toHaveBeenCalledWith(
    "chat/conversations/group-1/leave",
    { new_owner_id: "owner-2" }
  )

  await chatService.leaveGroup("group-1")
  expect(apiClient.post).toHaveBeenCalledWith("chat/conversations/group-1/leave", undefined)
})
