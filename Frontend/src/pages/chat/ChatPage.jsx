import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { useAuth } from "@/context/authState"
import { chatService } from "@/api/chatService"
import { useChatSocket } from "@/hooks/useChatSocket"
import { ConversationList } from "@/components/chat/ConversationList"
import { ChatWindow } from "@/components/chat/ChatWindow"
import { EmptyChatState } from "@/components/chat/EmptyChatState"
import { UserSearchModal } from "@/components/chat/UserSearchModal"
import { CreateGroupModal } from "@/components/chat/CreateGroupModal"
import { CreateBroadcastModal } from "@/components/chat/CreateBroadcastModal"
import { GroupDetailsSheet } from "@/components/chat/GroupDetailsSheet"
import { toast } from "sonner"

export function ChatPage() {
  const { user } = useAuth()
  const [conversations, setConversations] = useState([])
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [messages, setMessages] = useState([])
  const [isLoadingConversations, setIsLoadingConversations] = useState(true)
  const [conversationsError, setConversationsError] = useState("")
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const [nextCursor, setNextCursor] = useState(null)
  const [messagesError, setMessagesError] = useState("")
  const [messagesErrorKind, setMessagesErrorKind] = useState("history")
  const activeConversationRef = useRef(null)
  const loadVersionRef = useRef(0)
  const historyVersionRef = useRef(0)
  const messagesRef = useRef([])
  const conversationsRef = useRef([])
  const historyLoadedRef = useRef(false)
  const conversationLoadVersionRef = useRef(0)

  // Modals & Sheets
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false)
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false)
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false)
  const [isDetailsSheetOpen, setIsDetailsSheetOpen] = useState(false)
  const [detailsRefreshKey, setDetailsRefreshKey] = useState(0)

  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 768)
  // Structure: { [conversationId]: { [userId]: userName } }
  const [typingByConversation, setTypingByConversation] = useState({})
  const [presenceByUser, setPresenceByUser] = useState({})
  const safetyTimeoutsRef = useRef({})

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  useEffect(() => {
    conversationsRef.current = conversations
  }, [conversations])

  // Track responsive screen size
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768)
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  // Load initial conversations list
  useEffect(() => {
    let ignore = false
    const version = ++conversationLoadVersionRef.current
    async function init() {
      try {
        const data = await chatService.getConversations()
        if (!ignore && conversationLoadVersionRef.current === version) {
          setConversations(data || [])
          setConversationsError("")
          setIsLoadingConversations(false)
        }
      } catch (err) {
        console.error("Failed to load conversations:", err)
        if (!ignore && conversationLoadVersionRef.current === version) {
          setConversationsError("Could not load conversations.")
          setIsLoadingConversations(false)
        }
      }
    }
    init()
    return () => {
      ignore = true
    }
  }, [])

  const reloadConversations = useCallback(async () => {
    const version = ++conversationLoadVersionRef.current
    try {
      const data = await chatService.getConversations()
      if (conversationLoadVersionRef.current === version) {
        setConversations(data || [])
        setConversationsError("")
        setIsLoadingConversations(false)
      }
    } catch (err) {
      console.error("Failed to reload conversations:", err)
      if (conversationLoadVersionRef.current === version) {
        setConversationsError("Could not refresh conversations.")
        setIsLoadingConversations(false)
      }
    }
  }, [])

  // Load messages when active conversation changes
  const loadActiveMessages = useCallback(async (convId, { preserveHistory = false } = {}) => {
    const version = ++loadVersionRef.current
    if (!preserveHistory) setIsLoadingMessages(true)
    if (!preserveHistory || !messagesError) {
      setMessagesError("")
      setMessagesErrorKind("history")
    }
    try {
      let res = await chatService.getMessages(convId)
      let incoming = res?.messages || []
      const known = preserveHistory
        ? new Set(messagesRef.current.filter((message) => message.status !== "sending" && message.status !== "failed").map((message) => message.id))
        : new Set()
      let pages = 0
      while (known.size && res?.has_more && res?.next_cursor && !incoming.some((message) => known.has(message.id)) && pages++ < 20) {
        if (activeConversationRef.current !== convId || loadVersionRef.current !== version) return
        res = await chatService.getMessages(convId, { before: res.next_cursor })
        if (!res?.messages?.length) break
        incoming = [...(res?.messages || []), ...incoming]
      }
      if (activeConversationRef.current !== convId || loadVersionRef.current !== version) return
      setMessages((prev) => {
        const known = new Set(incoming.map((message) => message.id))
        const clientIds = new Set(incoming.map((message) => message.client_message_id).filter(Boolean))
        return [...incoming, ...prev.filter((message) =>
          message.conversation_id === convId &&
          !known.has(message.id) &&
          !clientIds.has(message.temp_id || message.id)
        )].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || String(a.id).localeCompare(String(b.id)))
      })
      if (!preserveHistory || !historyLoadedRef.current) setNextCursor(res?.next_cursor || null)
      historyLoadedRef.current = true
      try {
        await chatService.markAsRead(convId)
        if (activeConversationRef.current === convId) {
          setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
          )
        }
      } catch (err) {
        console.error("Failed to mark conversation as read:", err)
      }
    } catch (err) {
      console.error("Failed to load conversation messages:", err)
      if (activeConversationRef.current === convId && loadVersionRef.current === version) {
        setMessagesError("Could not load messages. Try again.")
        setMessagesErrorKind("history")
      }
    } finally {
      if (activeConversationRef.current === convId && loadVersionRef.current === version) {
        setIsLoadingMessages(false)
      }
    }
  }, [messagesError])

  const loadOlderMessages = useCallback(async () => {
    const convId = activeConversationRef.current
    const cursor = nextCursor
    const version = historyVersionRef.current
    if (!convId || !cursor || isLoadingOlder) return
    setIsLoadingOlder(true)
    setMessagesError("")
    try {
      const res = await chatService.getMessages(convId, { before: cursor })
      if (activeConversationRef.current !== convId || historyVersionRef.current !== version) return
      setMessages((prev) => {
        const known = new Set(prev.map((message) => message.id))
        return [...(res?.messages || []).filter((message) => !known.has(message.id)), ...prev]
      })
      setNextCursor(res?.next_cursor || null)
    } catch (err) {
      console.error("Failed to load older messages:", err)
      if (activeConversationRef.current === convId && historyVersionRef.current === version) {
        setMessagesError("Could not load older messages. Try again.")
        setMessagesErrorKind("older")
      }
    } finally {
      if (activeConversationRef.current === convId && historyVersionRef.current === version) {
        setIsLoadingOlder(false)
      }
    }
  }, [nextCursor, isLoadingOlder])

  const activateConversation = useCallback((convId) => {
    loadVersionRef.current += 1
    historyVersionRef.current += 1
    activeConversationRef.current = convId
    setActiveConversationId(convId)
    setMessages([])
    messagesRef.current = []
    historyLoadedRef.current = false
    setNextCursor(null)
    setIsLoadingOlder(false)
    setMessagesError("")
    loadActiveMessages(convId)
  }, [loadActiveMessages])

  const handleSelectConversation = useCallback(
    (conv) => {
      activateConversation(conv.id)
    },
    [activateConversation]
  )

  // WebSocket event handlers
  const handleIncomingMessage = useCallback(
    (message) => {
      // 1. If currently in this conversation, append message and mark as read
      if (message.conversation_id === activeConversationRef.current) {
        setMessages((prev) => {
          // Avoid duplicate messages
          if (prev.some((m) => m.id === message.id)) return prev
          if (message.client_message_id) {
            const pending = prev.findIndex((m) => (m.temp_id || m.id) === message.client_message_id)
            if (pending !== -1) return prev.map((m, index) => index === pending ? { ...message, status: "sent" } : m)
          }
          return [...prev, message]
        })
        if (message.sender_id !== user?.id) {
          chatService.markAsRead(message.conversation_id).catch(() => {})
        }
      }

      // 2. Message received from sender clears active typing indicator for that user
      if (message.sender_id !== user?.id) {
        const key = `${message.conversation_id}:${message.sender_id}`
        if (safetyTimeoutsRef.current[key]) {
          clearTimeout(safetyTimeoutsRef.current[key])
          delete safetyTimeoutsRef.current[key]
        }
        setTypingByConversation((prev) => {
          if (!prev[message.conversation_id]?.[message.sender_id]) return prev
          const nextConv = { ...prev[message.conversation_id] }
          delete nextConv[message.sender_id]
          return { ...prev, [message.conversation_id]: nextConv }
        })
      }

      // 3. Update conversation list preview and unread count
      if (!conversationsRef.current.some((c) => c.id === message.conversation_id)) {
        reloadConversations()
        return
      }
      conversationLoadVersionRef.current += 1
      setConversations((prev) => {
        const existingIdx = prev.findIndex((c) => c.id === message.conversation_id)
        if (existingIdx === -1) return prev

        const target = prev[existingIdx]
        const isCurrentOpen = message.conversation_id === activeConversationRef.current
        const updated = {
          ...target,
          last_message: message,
          updated_at: message.created_at,
          unread_count: isCurrentOpen
            ? 0
            : (target.unread_count || 0) + (message.sender_id !== user?.id ? 1 : 0),
        }

        const rest = prev.filter((_, idx) => idx !== existingIdx)
        // Move updated conversation to top
        return [updated, ...rest]
      })
    },
    [user?.id, reloadConversations]
  )

  const handleMessageSent = useCallback((message, tempId) => {
    conversationLoadVersionRef.current += 1
    // Reconcile optimistic temporary message
    setMessages((prev) =>
      prev.map((m) => {
        if (m.temp_id === tempId || m.id === tempId) {
          return { ...message, status: "sent" }
        }
        return m
      })
    )

    // Update last message in conversation list
    setConversations((prev) => {
      const target = prev.find((c) => c.id === message.conversation_id)
      return target
        ? [{ ...target, last_message: message, updated_at: message.created_at }, ...prev.filter((c) => c.id !== target.id)]
        : prev
    })
  }, [])

  const handleMessageFailed = useCallback((error, tempId) => {
    setMessages((prev) =>
      prev.map((m) => {
        if (m.temp_id === tempId || m.id === tempId) {
          return { ...m, status: "failed", error }
        }
        return m
      })
    )
  }, [])

  const handlePresenceChange = useCallback((userId, isOnline, lastSeenAt) => {
    const normalizedUserId = String(userId || "").toLowerCase()
    setPresenceByUser((prev) => ({
      ...prev,
      [normalizedUserId]: {
        is_online: isOnline,
        last_seen_at: lastSeenAt || prev[normalizedUserId]?.last_seen_at,
      },
    }))
    setConversations((prev) =>
      prev.map((c) => {
        const participantId = String(c.other_participant?.id || "").toLowerCase()
        const participants = c.participants?.map((p) =>
          String(p.user_id).toLowerCase() === normalizedUserId
            ? { ...p, is_online: isOnline, last_seen_at: lastSeenAt || p.last_seen_at }
            : p
        )
        if (participantId === normalizedUserId) {
          const resolvedLastSeen = isOnline
            ? c.other_participant?.last_seen_at
            : (lastSeenAt || c.other_participant?.last_seen_at || new Date().toISOString())
          return {
            ...c,
            other_participant: {
              ...c.other_participant,
              is_online: isOnline,
              last_seen_at: resolvedLastSeen,
            },
            participants,
          }
        }
        return participants ? { ...c, participants } : c
      })
    )
  }, [])

  const handleReadReceipt = useCallback(
    (conversationId, readerId, lastReadAt) => {
      if (readerId === user?.id) {
        setConversations((prev) => prev.map((c) =>
          c.id === conversationId ? { ...c, unread_count: 0 } : c
        ))
        return
      }
      // 1. If currently viewing this conversation, mark all outgoing messages as read
      if (conversationId === activeConversationRef.current && conversationsRef.current.find((c) => c.id === conversationId)?.type === "DIRECT") {
        setMessages((prev) =>
          prev.map((msg) => {
            if (msg.sender_id === user?.id && !msg.is_read) {
              if (
                !lastReadAt ||
                !msg.created_at ||
                new Date(msg.created_at) <= new Date(lastReadAt)
              ) {
                return { ...msg, is_read: true }
              }
            }
            return msg
          })
        )
      }

      // 2. Also update last_message in conversation list
      setConversations((prev) =>
        prev.map((c) => {
          if (
            c.id === conversationId &&
            c.type === "DIRECT" &&
            c.last_message &&
            c.last_message.sender_id === user?.id &&
            (!lastReadAt || new Date(c.last_message.created_at) <= new Date(lastReadAt))
          ) {
            return {
              ...c,
              last_message: {
                ...c.last_message,
                is_read: true,
              },
            }
          }
          return c
        })
      )
    },
    [user?.id]
  )

  const handleTyping = useCallback(
    (conversationId, userId, isTyping, userName) => {
      // Ignore typing events from self
      if (userId === user?.id) return

      const key = `${conversationId}:${userId}`

      if (isTyping) {
        if (safetyTimeoutsRef.current[key]) {
          clearTimeout(safetyTimeoutsRef.current[key])
        }

        setTypingByConversation((prev) => ({
          ...prev,
          [conversationId]: {
            ...(prev[conversationId] || {}),
            [userId]: userName || "Someone",
          },
        }))

        // Set a 5-second safety auto-clear timer in case typing_stop packet was dropped
        // The sender emits heartbeats every 2s while actively typing, continuously refreshing this timer
        safetyTimeoutsRef.current[key] = setTimeout(() => {
          setTypingByConversation((prev) => {
            if (!prev[conversationId]?.[userId]) return prev
            const nextConv = { ...prev[conversationId] }
            delete nextConv[userId]
            return { ...prev, [conversationId]: nextConv }
          })
          delete safetyTimeoutsRef.current[key]
        }, 5000)
      } else {
        if (safetyTimeoutsRef.current[key]) {
          clearTimeout(safetyTimeoutsRef.current[key])
          delete safetyTimeoutsRef.current[key]
        }
        setTypingByConversation((prev) => {
          if (!prev[conversationId]?.[userId]) return prev
          const nextConv = { ...prev[conversationId] }
          delete nextConv[userId]
          return { ...prev, [conversationId]: nextConv }
        })
      }
    },
    [user?.id]
  )

  const handleConversationUpdatedEvent = useCallback(
    (eventData) => {
      if (eventData.type === "conversation_created" && activeConversationId === eventData.conversation_id) return
      if (user?.id && (eventData.removed_user_id === user?.id || eventData.left_user_id === user?.id)) {
        conversationLoadVersionRef.current += 1
        setIsLoadingConversations(false)
        // Current user was removed from the group
        setConversations((prev) => prev.filter((c) => c.id !== eventData.conversation_id))
        if (activeConversationId === eventData.conversation_id) {
          loadVersionRef.current += 1
          historyVersionRef.current += 1
          setIsLoadingMessages(false)
          setIsLoadingOlder(false)
          activeConversationRef.current = null
          setActiveConversationId(null)
          setMessages([])
          setIsDetailsSheetOpen(false)
        }
      } else {
        reloadConversations()
        if (activeConversationId === eventData.conversation_id) {
          setDetailsRefreshKey((value) => value + 1)
          loadActiveMessages(activeConversationId, { preserveHistory: true })
        }
      }
    },
    [user?.id, activeConversationId, reloadConversations, loadActiveMessages]
  )

  // Clear all safety timers on unmount
  useEffect(() => {
    const timeoutsRef = safetyTimeoutsRef
    return () => {
      const timeouts = timeoutsRef.current
      Object.values(timeouts).forEach((t) => clearTimeout(t))
    }
  }, [])

  const handleReconnect = useCallback(() => {
    setTypingByConversation({})
    reloadConversations()
    if (activeConversationId) {
      loadActiveMessages(activeConversationId, { preserveHistory: true })
    }
  }, [reloadConversations, loadActiveMessages, activeConversationId])

  // Initialize persistent chat socket
  const {
    status: socketStatus,
    startTyping: socketStartTyping,
    stopTyping: socketStopTyping,
    reconnect,
  } = useChatSocket({
    onMessage: handleIncomingMessage,
    onMessageSent: handleMessageSent,
    onMessageFailed: handleMessageFailed,
    onPresenceChange: handlePresenceChange,
    onReadReceipt: handleReadReceipt,
    onTyping: handleTyping,
    onConversationUpdated: handleConversationUpdatedEvent,
    onReconnect: handleReconnect,
  })


  const handleTypingStart = useCallback(() => {
    if (activeConversationId) {
      socketStartTyping(activeConversationId)
    }
  }, [activeConversationId, socketStartTyping])

  const handleTypingStop = useCallback(() => {
    if (activeConversationId) {
      socketStopTyping(activeConversationId)
    }
  }, [activeConversationId, socketStopTyping])

  const persistMessage = useCallback(async (conversationId, content, clientId) => {
    try {
      const message = await chatService.sendMessage(conversationId, content, clientId)
      handleMessageSent(message, clientId)
    } catch (error) {
      handleMessageFailed(error.message, clientId)
    }
  }, [handleMessageSent, handleMessageFailed])

  // Use one persistence path for new messages and retries.
  const handleSendMessage = useCallback(
    async (content) => {
      if (!activeConversationId || !user) return

      const tempId = crypto.randomUUID()
      const optimisticMsg = {
        id: tempId,
        temp_id: tempId,
        conversation_id: activeConversationId,
        sender_id: user.id,
        sender: {
          id: user.id,
          first_name: user.first_name,
          last_name: user.last_name,
        },
        content,
        created_at: new Date().toISOString(),
        status: "sending",
      }

      // Add optimistic message to list immediately
      setMessages((prev) => [...prev, optimisticMsg])

      await persistMessage(activeConversationId, content, tempId)
    },
    [activeConversationId, user, persistMessage]
  )

  // Retry sending a failed message
  const handleRetryMessage = useCallback(
    (msg) => {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: "sending" } : m))
      )
      void persistMessage(msg.conversation_id, msg.content, msg.temp_id || msg.id)
    },
    [persistMessage]
  )

  // Starting a direct conversation from user search
  const handleStartConversationWithUser = useCallback(
    async (selectedUser) => {
      try {
        const conv = await chatService.createConversation(selectedUser.id)
        conversationLoadVersionRef.current += 1
        setIsLoadingConversations(false)
        setConversations((prev) => {
          if (prev.some((c) => c.id === conv.id)) return prev
          return [conv, ...prev]
        })
        activateConversation(conv.id)
      } catch (err) {
        console.error("Failed to create conversation:", err)
        toast.error(err.message || "Could not start conversation.")
      }
    },
    [activateConversation]
  )

  // Handling new group created
  const handleGroupCreated = useCallback(
    (group) => {
      conversationLoadVersionRef.current += 1
      setIsLoadingConversations(false)
      setIsLoadingConversations(false)
      setConversations((prev) => [group, ...prev.filter((c) => c.id !== group.id)])
      activateConversation(group.id)
    },
    [activateConversation]
  )

  // Handling new broadcast created
  const handleBroadcastCreated = useCallback(
    (broadcast) => {
      conversationLoadVersionRef.current += 1
      setIsLoadingConversations(false)
      setConversations((prev) => [broadcast, ...prev.filter((c) => c.id !== broadcast.id)])
      activateConversation(broadcast.id)
    },
    [activateConversation]
  )

  // Handling conversation updated (e.g. rename or participant added)
  const handleConversationUpdated = useCallback((updatedConv) => {
    if (updatedConv?.id) {
      setConversations((prev) =>
        prev.map((c) => (c.id === updatedConv.id ? { ...c, ...updatedConv } : c))
      )
    }
    reloadConversations()
  }, [reloadConversations])

  // Handling leaving a group
  const handleLeaveSuccess = useCallback(
    (convId) => {
      conversationLoadVersionRef.current += 1
      setConversations((prev) => prev.filter((c) => c.id !== convId))
      if (activeConversationId === convId) {
        loadVersionRef.current += 1
        historyVersionRef.current += 1
        setIsLoadingMessages(false)
        setIsLoadingOlder(false)
        activeConversationRef.current = null
        setActiveConversationId(null)
        setMessages([])
      }
    },
    [activeConversationId]
  )

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  )

  // Calculate typing status & formatted text for active conversation
  const { isTypingActive, typingText } = useMemo(() => {
    if (!activeConversation || activeConversation.type === "BROADCAST") {
      return { isTypingActive: false, typingText: null }
    }

    const convTyping = typingByConversation[activeConversation.id] || {}
    const usersList = Object.values(convTyping).filter(Boolean)

    if (usersList.length === 0) {
      return { isTypingActive: false, typingText: null }
    }

    // DIRECT: show dots without name
    if (activeConversation.type === "DIRECT" || !activeConversation.type) {
      return { isTypingActive: true, typingText: null }
    }

    // GROUP: format user names
    if (usersList.length === 1) {
      return { isTypingActive: true, typingText: `${usersList[0]} is typing...` }
    }
    if (usersList.length === 2) {
      return { isTypingActive: true, typingText: `${usersList[0]} and ${usersList[1]} are typing...` }
    }
    return {
      isTypingActive: true,
      typingText: `${usersList[0]}, ${usersList[1]} and ${usersList.length - 2} others are typing...`,
    }
  }, [activeConversation, typingByConversation])

  return (
    <div className="flex h-full w-full min-h-0 overflow-hidden bg-background">
      {/* Left / Conversation List (visible on desktop or on mobile when no active conversation) */}
      <div
        className={`h-full w-full md:w-[340px] lg:w-[380px] shrink-0 ${
          isMobile && activeConversationId ? "hidden" : "block"
        }`}
      >
        <ConversationList
          conversations={conversations}
          activeConversationId={activeConversationId}
          onSelectConversation={handleSelectConversation}
          onOpenNewChat={() => setIsSearchModalOpen(true)}
          onOpenNewGroup={() => setIsGroupModalOpen(true)}
          onOpenNewBroadcast={() => setIsBroadcastModalOpen(true)}
          isLoading={isLoadingConversations}
          error={conversationsError}
          onRetryLoad={reloadConversations}
          socketStatus={socketStatus}
          onRetryConnect={reconnect}
          currentUserId={user?.id}
        />
      </div>

      {/* Right / Chat Window (visible on desktop or on mobile when active conversation is selected) */}
      <div
        className={`h-full flex-1 min-h-0 overflow-hidden ${
          isMobile && !activeConversationId ? "hidden" : "flex flex-col"
        }`}
      >
        {activeConversation ? (
          <ChatWindow
            conversation={activeConversation}
            messages={messages}
            currentUserId={user?.id}
            isLoadingMessages={isLoadingMessages}
            isLoadingOlder={isLoadingOlder}
            hasOlderMessages={Boolean(nextCursor)}
            onLoadOlder={loadOlderMessages}
            messagesError={messagesError}
            onRetryLoad={() => messagesErrorKind === "older" ? loadOlderMessages() : loadActiveMessages(activeConversationId, { preserveHistory: messages.length > 0 })}
            isTyping={isTypingActive}
            typingText={typingText}
            onSendMessage={handleSendMessage}
            onRetryMessage={handleRetryMessage}
            onTypingStart={handleTypingStart}
            onTypingStop={handleTypingStop}
            onBack={() => {
              loadVersionRef.current += 1
              historyVersionRef.current += 1
              setIsLoadingMessages(false)
              setIsLoadingOlder(false)
              activeConversationRef.current = null
              setActiveConversationId(null)
            }}
            onOpenDetails={() => setIsDetailsSheetOpen(true)}
            isMobile={isMobile}
          />
        ) : (
          <EmptyChatState onNewChat={() => setIsSearchModalOpen(true)} />
        )}
      </div>

      {/* User Search & Discovery Modal (Direct Message) */}
      <UserSearchModal
        isOpen={isSearchModalOpen}
        onOpenChange={setIsSearchModalOpen}
        onSelectUser={handleStartConversationWithUser}
      />

      {/* Create Group Modal */}
      <CreateGroupModal
        isOpen={isGroupModalOpen}
        onOpenChange={setIsGroupModalOpen}
        onGroupCreated={handleGroupCreated}
        currentUserId={user?.id}
      />

      {/* Create Broadcast Modal */}
      <CreateBroadcastModal
        isOpen={isBroadcastModalOpen}
        onOpenChange={setIsBroadcastModalOpen}
        onBroadcastCreated={handleBroadcastCreated}
        currentUserId={user?.id}
      />

      {/* Group / Broadcast Details Sheet */}
      {activeConversation && activeConversation.type !== "DIRECT" && (
        <GroupDetailsSheet
          key={activeConversation.id}
          isOpen={isDetailsSheetOpen}
          refreshKey={detailsRefreshKey}
          presenceByUser={presenceByUser}
          onOpenChange={setIsDetailsSheetOpen}
          conversation={activeConversation}
          currentUserId={user?.id}
          onConversationUpdated={handleConversationUpdated}
          onLeaveSuccess={handleLeaveSuccess}
        />
      )}
    </div>
  )
}

export default ChatPage

