// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { ChatPage } from "./ChatPage"
import { chatService } from "@/api/chatService"

const socketCallbacks = vi.hoisted(() => ({ current: null }))

vi.mock("@/context/authState", () => ({
  useAuth: () => ({ user: { id: "me", first_name: "Test" } }),
}))
vi.mock("@/hooks/useChatSocket", () => ({
  useChatSocket: (callbacks) => {
    socketCallbacks.current = callbacks
    return { status: "connected", startTyping: vi.fn(), stopTyping: vi.fn() }
  },
}))
vi.mock("@/api/chatService", () => ({
  chatService: {
    getConversations: vi.fn(), getMessages: vi.fn(), markAsRead: vi.fn(),
  },
}))
vi.mock("@/components/chat/ConversationList", () => ({
  ConversationList: ({ conversations, onSelectConversation }) => <div>
    {conversations.map((conversation) =>
      <button key={conversation.id} onClick={() => onSelectConversation(conversation)}>
        {conversation.name} ({conversation.unread_count || 0})
      </button>
    )}
  </div>,
}))
vi.mock("@/components/chat/ChatWindow", () => ({
  ChatWindow: ({ conversation, messages, hasOlderMessages, onLoadOlder, messagesError, onRetryLoad }) => <div>
    <h1>{conversation.name}</h1>
    {messagesError && <button onClick={onRetryLoad}>Retry messages</button>}
    {hasOlderMessages && <button onClick={onLoadOlder}>Load older</button>}
    {messages.map((message) => <p key={message.id} data-read={String(Boolean(message.is_read))}>{message.content}</p>)}
  </div>,
}))
vi.mock("@/components/chat/EmptyChatState", () => ({ EmptyChatState: () => null }))
vi.mock("@/components/chat/UserSearchModal", () => ({ UserSearchModal: () => null }))
vi.mock("@/components/chat/CreateGroupModal", () => ({ CreateGroupModal: () => null }))
vi.mock("@/components/chat/CreateBroadcastModal", () => ({ CreateBroadcastModal: () => null }))
vi.mock("@/components/chat/GroupDetailsSheet", () => ({ GroupDetailsSheet: () => null }))

afterEach(() => cleanup())

beforeEach(() => {
  chatService.getConversations.mockReset().mockResolvedValue([
    { id: "one", name: "One", type: "DIRECT" },
    { id: "two", name: "Two", type: "DIRECT" },
  ])
  chatService.getMessages.mockReset()
  chatService.markAsRead.mockReset().mockResolvedValue({ success: true })
  socketCallbacks.current = null
})

it("does not show a slow response from a previously selected conversation", async () => {
  let resolveFirst
  chatService.getMessages
    .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
    .mockResolvedValueOnce({ messages: [{ id: "m2", conversation_id: "two", content: "Second message" }] })

  render(<ChatPage />)
  await screen.findByRole("button", { name: "One (0)" })
  fireEvent.click(screen.getByRole("button", { name: "One (0)" }))
  fireEvent.click(screen.getByRole("button", { name: "Two (0)" }))
  await screen.findByText("Second message")
  await act(async () => {
    resolveFirst({ messages: [{ id: "m1", conversation_id: "one", content: "Stale message" }] })
  })
  expect(screen.queryByText("Stale message")).toBeNull()
  expect(screen.getByRole("heading", { name: "Two" })).toBeTruthy()
})

it("keeps the oldest-page boundary after a live refresh", async () => {
  chatService.getMessages
    .mockResolvedValueOnce({ messages: [{ id: "new", conversation_id: "one", content: "New", created_at: "2026-12-04T12:00:00Z" }], has_more: true, next_cursor: "cursor-1" })
    .mockResolvedValueOnce({ messages: [{ id: "old", conversation_id: "one", content: "Old", created_at: "2026-12-03T12:00:00Z" }], has_more: false, next_cursor: null })
    .mockResolvedValueOnce({ messages: [{ id: "new", conversation_id: "one", content: "New", created_at: "2026-12-04T12:00:00Z" }], has_more: true, next_cursor: "cursor-1" })

  render(<ChatPage />)
  fireEvent.click(await screen.findByRole("button", { name: "One (0)" }))
  fireEvent.click(await screen.findByRole("button", { name: "Load older" }))
  await screen.findByText("Old")
  await act(async () => socketCallbacks.current.onConversationUpdated({ type: "conversation_updated", conversation_id: "one" }))
  expect(screen.queryByRole("button", { name: "Load older" })).toBeNull()
  expect(screen.getByText("Old")).toBeTruthy()
})

it("restores pagination after initial history fails and a live message arrives", async () => {
  chatService.getMessages
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ messages: [{ id: "live", conversation_id: "one", content: "Live", created_at: "2026-12-04T12:00:00Z" }], has_more: true, next_cursor: "older-cursor" })
  render(<ChatPage />)
  fireEvent.click(await screen.findByRole("button", { name: "One (0)" }))
  await screen.findByRole("button", { name: "Retry messages" })
  await act(async () => socketCallbacks.current.onMessage({ id: "live", conversation_id: "one", sender_id: "other", content: "Live", created_at: "2026-12-04T12:00:00Z" }))
  fireEvent.click(screen.getByRole("button", { name: "Retry messages" }))
  expect(await screen.findByRole("button", { name: "Load older" })).toBeTruthy()
})

it("clears unread in another tab without marking outgoing messages as read", async () => {
  chatService.getConversations.mockResolvedValue([{ id: "one", name: "One", type: "DIRECT", unread_count: 2 }])
  chatService.getMessages.mockResolvedValue({ messages: [{ id: "out", conversation_id: "one", sender_id: "me", content: "Sent", is_read: false }] })
  render(<ChatPage />)
  await screen.findByRole("button", { name: "One (2)" })
  await act(async () => socketCallbacks.current.onReadReceipt("one", "me", "2026-12-04T12:00:00Z"))
  expect(screen.getByRole("button", { name: "One (0)" })).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "One (0)" }))
  expect((await screen.findByText("Sent")).getAttribute("data-read")).toBe("false")
})
