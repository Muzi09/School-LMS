import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useSession } from './session';

export type ChatUser = { id: string; first_name: string; last_name: string; role_name?: string | null; is_online?: boolean; last_seen_at?: string | null };
export type Participant = ChatUser & { user_id: string; group_role: string };
export type ChatMessage = { id: string; conversation_id: string; client_message_id?: string | null; sender_id: string; sender_name?: string | null; content: string; message_type: string; created_at: string; is_read: boolean; status?: 'sending' | 'failed' | 'sent' };
export type Conversation = { id: string; type: 'DIRECT' | 'GROUP' | 'BROADCAST'; name: string | null; created_by_id: string | null; other_participant: ChatUser | null; participants: Participant[]; participant_count: number; last_message: ChatMessage | null; unread_count: number; updated_at: string };
export type ConversationDetails = Pick<Conversation, 'id' | 'type' | 'name' | 'created_by_id' | 'participants'>;
type MessagePage = { messages: ChatMessage[]; has_more: boolean; next_cursor: string | null };
type ChatContextValue = {
  conversations: Conversation[]; loading: boolean; error: string; connected: boolean;
  refresh(): Promise<void>; searchUsers(query: string): Promise<ChatUser[]>;
  createDirect(userId: string): Promise<Conversation>; createGroup(name: string, ids: string[]): Promise<Conversation>; createBroadcast(name: string, ids: string[]): Promise<Conversation>;
  getDetails(id: string): Promise<ConversationDetails>; updateName(id: string, name: string): Promise<void>;
  addParticipants(id: string, ids: string[]): Promise<void>; removeParticipant(id: string, userId: string): Promise<void>;
  leave(id: string, newOwnerId?: string): Promise<void>;
  getMessages(id: string, before?: string): Promise<MessagePage>; send(id: string, content: string, clientId: string): Promise<ChatMessage>;
  markRead(id: string): Promise<void>; startTyping(id: string): void; stopTyping(id: string): void;
  subscribe(listener: (event: ChatEvent) => void): () => void;
};
export type ChatEvent = { type: string; message?: ChatMessage; conversation_id?: string; user_id?: string; reader_id?: string; last_read_at?: string; is_typing?: boolean; user_name?: string; is_online?: boolean; last_seen_at?: string; removed_user_id?: string; left_user_id?: string };
const Context = createContext<ChatContextValue | null>(null);
export function useChat() { const value = useContext(Context); if (!value) throw new Error('Missing chat provider'); return value; }

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user, chatRequest, chatSocketUrl, chatSocketToken } = useSession();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const conversationsRef = useRef<Conversation[]>([]);
  useEffect(() => { conversationsRef.current = conversations; }, [conversations]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const listeners = useRef(new Set<(event: ChatEvent) => void>());
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const generation = useRef(0);
  const mounted = useRef(true);
  const refresh = useCallback(async () => {
    if (!user) return;
    const version = ++generation.current;
    setLoading(true); setError('');
    try {
      const items = await chatRequest<Conversation[]>('/conversations');
      if (mounted.current && version === generation.current) setConversations(items);
    } catch (cause) {
      if (mounted.current && version === generation.current) setError(cause instanceof Error ? cause.message : 'Could not load conversations.');
    } finally { if (mounted.current && version === generation.current) setLoading(false); }
  }, [chatRequest, user]);
  useEffect(() => {
    mounted.current = true;
    if (user) void Promise.resolve().then(refresh);
    else { generation.current++; void Promise.resolve().then(() => setConversations([])); }
    return () => { mounted.current = false; generation.current++; };
  }, [user?.id, refresh]);
  useEffect(() => {
    if (!user) return;
    let stopped = false;
    let heartbeat: ReturnType<typeof setInterval> | null = null;
    const connect = () => {
      if (stopped || AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      const url = chatSocketUrl();
      const token = chatSocketToken();
      if (!url || !token) return;
      const NativeWebSocket = WebSocket as unknown as new (url: string, protocols: string[] | undefined, options: { headers: Record<string, string> }) => WebSocket;
      const ws = new NativeWebSocket(url, undefined, { headers: { Authorization: `Bearer ${token}` } });
      socket.current = ws;
      ws.onopen = () => {
        if (stopped || socket.current !== ws) return;
        attempts.current = 0; setConnected(true); void refresh();
        heartbeat = setInterval(() => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping' })); }, 20000);
      };
      ws.onmessage = ({ data }) => {
        if (stopped || socket.current !== ws) return;
        try {
          const event = JSON.parse(String(data)) as ChatEvent;
          if (event.type === 'message' && event.message) {
            if (!conversationsRef.current.some((item) => item.id === event.message!.conversation_id)) void refresh();
            setConversations((current) => {
              const conversation = current.find((item) => item.id === event.message?.conversation_id);
              if (!conversation) return current;
              return [{ ...conversation, last_message: event.message!, updated_at: event.message!.created_at,
                unread_count: event.message!.sender_id === user.id ? conversation.unread_count : conversation.unread_count + 1 },
              ...current.filter((item) => item.id !== conversation.id)];
            });
          } else if (event.type === 'conversation_created' || event.type === 'conversation_updated') void refresh();
          else if (event.type === 'presence' && event.user_id) setConversations((current) => current.map((item) => item.other_participant && item.other_participant.id === event.user_id
            ? { ...item, other_participant: { ...item.other_participant, is_online: event.is_online, last_seen_at: event.last_seen_at } } : item));
          listeners.current.forEach((listener) => listener(event));
        } catch { /* Ignore malformed server events. */ }
      };
      ws.onclose = (event) => {
        if (socket.current !== ws) return;
        if (__DEV__) console.warn('Chat socket closed', event.code, event.reason);
        if (heartbeat) { clearInterval(heartbeat); heartbeat = null; }
        socket.current = null;
        if (stopped) return;
        setConnected(false);
        if (event.code !== 1008 && AppState.currentState !== 'background' && AppState.currentState !== 'inactive') retry.current = setTimeout(() => { retry.current = null; connect(); }, Math.min(1000 * 2 ** attempts.current++, 15000));
      };
      ws.onerror = () => { if (socket.current === ws) { if (__DEV__) console.warn('Chat socket error'); setConnected(false); } };
    };
    connect();
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') { if (retry.current) clearTimeout(retry.current); socket.current?.close(); }
      else if (!socket.current) { if (retry.current) { clearTimeout(retry.current); retry.current = null; } attempts.current = 0; connect(); }
    });
    return () => { stopped = true; appState.remove(); if (retry.current) clearTimeout(retry.current); if (heartbeat) clearInterval(heartbeat); socket.current?.close(); socket.current = null; setConnected(false); };
  }, [user?.id, chatSocketUrl, chatSocketToken, refresh]);
  const subscribe = useCallback((listener: (event: ChatEvent) => void) => { listeners.current.add(listener); return () => { listeners.current.delete(listener); }; }, []);
  const emit = useCallback((type: string, conversation_id: string) => { if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify({ type, conversation_id })); }, []);
  const value = useMemo<ChatContextValue>(() => ({
    conversations, loading, error, connected, refresh, subscribe,
    searchUsers: (query) => chatRequest<ChatUser[]>('/users' + (query ? '?search=' + encodeURIComponent(query) : '')),
    createDirect: async (userId) => { const result = await chatRequest<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ user_id: userId }) }); void refresh(); return result; },
    createGroup: async (name, ids) => { const result = await chatRequest<Conversation>('/conversations/groups', { method: 'POST', body: JSON.stringify({ name, participant_ids: ids }) }); void refresh(); return result; },
    createBroadcast: async (name, ids) => { const result = await chatRequest<Conversation>('/conversations/broadcasts', { method: 'POST', body: JSON.stringify({ name, recipient_ids: ids }) }); void refresh(); return result; },
    getDetails: (id) => chatRequest<ConversationDetails>(`/conversations/${id}/details`),
    updateName: async (id, name) => { await chatRequest(`/conversations/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }); await refresh(); },
    addParticipants: async (id, ids) => { await chatRequest(`/conversations/${id}/participants`, { method: 'POST', body: JSON.stringify({ user_ids: ids }) }); await refresh(); },
    removeParticipant: async (id, userId) => { await chatRequest(`/conversations/${id}/participants/${userId}`, { method: 'DELETE' }); await refresh(); },
    leave: async (id, newOwnerId) => { await chatRequest(`/conversations/${id}/leave`, { method: 'POST', body: newOwnerId ? JSON.stringify({ new_owner_id: newOwnerId }) : undefined }); await refresh(); },
    getMessages: (id, before) => chatRequest<MessagePage>(`/conversations/${id}/messages${before ? '?before=' + encodeURIComponent(before) : ''}`),
    send: (id, content, clientId) => chatRequest<ChatMessage>(`/conversations/${id}/messages`, { method: 'POST', body: JSON.stringify({ content, client_message_id: clientId }) }),
    markRead: async (id) => { await chatRequest(`/conversations/${id}/read`, { method: 'POST' }); setConversations((current) => current.map((item) => item.id === id ? { ...item, unread_count: 0 } : item)); },
    startTyping: (id) => emit('typing_start', id), stopTyping: (id) => emit('typing_stop', id),
  }), [conversations, loading, error, connected, refresh, subscribe, chatRequest, emit]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
