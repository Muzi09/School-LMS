import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import ChatHeader from './ChatHeader';
import { useChat, type ChatEvent, type ChatMessage, type ChatUser, type ConversationDetails } from '@/lib/chat';
import { useSession } from '@/lib/session';

function messageKey(item: ChatMessage) { return item.client_message_id ?? item.id; }
function merge(current: ChatMessage[], incoming: ChatMessage) {
  const without = current.filter((item) => item.id !== incoming.id && (!incoming.client_message_id || item.client_message_id !== incoming.client_message_id));
  return [...without, incoming].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id));
}
function uuid() { return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => { const n = Math.floor(Math.random() * 16); return (ch === 'x' ? n : n & 3 | 8).toString(16); }); }
const errorText = (cause: unknown) => cause instanceof Error ? cause.message : 'Something went wrong. Try again.';

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useSession();
  const chat = useChat();
  const chatRef = useRef(chat);
  useEffect(() => { chatRef.current = chat; }, [chat]);
  const conversation = chat.conversations.find((item) => item.id === id);
  const [details, setDetails] = useState<ConversationDetails | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [moreLoading, setMoreLoading] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState('');
  const [info, setInfo] = useState(false);
  const [rename, setRename] = useState('');
  const [managementBusy, setManagementBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [candidates, setCandidates] = useState<ChatUser[]>([]);
  const [memberQuery, setMemberQuery] = useState('');
  const [transferring, setTransferring] = useState(false);
  const list = useRef<FlatList<ChatMessage>>(null);
  const scrollToLatest = useRef(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isOwner = details?.created_by_id === user?.id;
  const canSend = details?.type !== 'BROADCAST' || isOwner;
  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true); setError('');
    try {
      const [meta, page] = await Promise.all([chatRef.current.getDetails(id), chatRef.current.getMessages(id)]);
      scrollToLatest.current = true;
      setDetails(meta); setRename(meta.name ?? ''); setMessages(page.messages); setCursor(page.next_cursor);
      await chatRef.current.markRead(id);
    } catch (cause) { setError(errorText(cause)); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { const task = Promise.resolve().then(load); void task; }, [load]);
  useEffect(() => {
    if (!id) return;
    return chatRef.current.subscribe((event: ChatEvent) => {
      if (event.type === 'message' && event.message?.conversation_id === id) {
        scrollToLatest.current = true;
        setMessages((current) => merge(current, event.message!));
        if (event.message.sender_id !== user?.id) void chatRef.current.markRead(id);
      }
      if (event.type === 'typing' && event.conversation_id === id && event.user_id !== user?.id) setTyping(event.is_typing ? `${event.user_name ?? 'Someone'} is typing…` : '');
      if (event.type === 'read_receipt' && event.conversation_id === id && event.reader_id !== user?.id && event.last_read_at) {
        const readThrough = Date.parse(event.last_read_at);
        if (Number.isFinite(readThrough)) setMessages((current) => current.map((item) => item.sender_id === user?.id && item.message_type === 'TEXT' && Date.parse(item.created_at) <= readThrough ? { ...item, is_read: true } : item));
      }
      if (event.type === 'conversation_updated' && event.conversation_id === id) void chatRef.current.getDetails(id).then(setDetails).catch(() => {});
    });
  }, [id, user?.id]);
  const older = async () => {
    if (!id || !cursor || moreLoading) return;
    setMoreLoading(true); setError('');
    try { const page = await chat.getMessages(id, cursor); setMessages((current) => [...page.messages.filter((m) => !current.some((old) => old.id === m.id)), ...current]); setCursor(page.next_cursor); }
    catch (cause) { setError(errorText(cause)); }
    finally { setMoreLoading(false); }
  };
  const send = async (item?: ChatMessage) => {
    if (!id) return;
    const content = (item?.content ?? draft).trim();
    if (!content || content.length > 5000) return;
    const clientId = item?.client_message_id ?? uuid();
    const pending: ChatMessage = item ? { ...item, status: 'sending' } : { id: clientId, client_message_id: clientId, conversation_id: id, sender_id: user?.id ?? '', content, message_type: 'TEXT', created_at: new Date().toISOString(), is_read: false, status: 'sending' };
    scrollToLatest.current = true;
    setMessages((current) => merge(current, pending));
    if (!item) setDraft('');
    chat.stopTyping(id);
    try { const saved = await chat.send(id, content, clientId); setMessages((current) => merge(current, { ...saved, status: 'sent' })); }
    catch { setMessages((current) => current.map((m) => messageKey(m) === clientId ? { ...m, status: 'failed' } : m)); }
  };
  const onDraft = (text: string) => {
    setDraft(text);
    if (!id) return;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    if (text) { chat.startTyping(id); typingTimer.current = setTimeout(() => chat.stopTyping(id), 1800); }
    else chat.stopTyping(id);
  };
  useEffect(() => () => { if (typingTimer.current) clearTimeout(typingTimer.current); if (id) chatRef.current.stopTyping(id); }, [id]);
  const manage = async (action: () => Promise<void>, refreshDetails = true) => { setManagementBusy(true); try { await action(); if (id && refreshDetails) setDetails(await chat.getDetails(id)); } catch (cause) { Alert.alert('Chat', errorText(cause)); } finally { setManagementBusy(false); } };
  useEffect(() => {
    if (!adding || !memberQuery.trim()) { setCandidates([]); return; }
    let active = true;
    const timer = setTimeout(() => { void chatRef.current.searchUsers(memberQuery).then((result) => { if (active) setCandidates(result); }).catch((cause) => { if (active) Alert.alert('Chat', errorText(cause)); }); }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [adding, memberQuery]);
  const leave = () => {
    if (!id) return;
    const others = details?.participants.filter((p) => p.user_id !== user?.id) ?? [];
    if (isOwner && others.length) { setTransferring(true); return; }
    Alert.alert('Leave chat?', 'You will no longer receive messages.', [{ text: 'Cancel' }, { text: 'Leave', style: 'destructive', onPress: () => void manage(async () => { await chat.leave(id); router.back(); }, false) }]);
  };
  const name = details?.type === 'DIRECT' ? conversation?.other_participant ? `${conversation.other_participant.first_name} ${conversation.other_participant.last_name}` : details?.participants.find((p) => p.user_id !== user?.id)?.first_name ?? 'Chat' : details?.name ?? conversation?.name ?? 'Chat';
  const variant = details?.type === 'GROUP' ? 'group' : details?.type === 'BROADCAST' ? 'broadcast' : 'dm';
  return <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><SafeAreaView testID="chat_conversation" style={styles.root} edges={['top', 'bottom']}><ChatHeader name={name} subtitle={typing || (variant === 'dm' ? conversation?.other_participant?.is_online ? 'Online' : 'Direct message' : `${details?.participants.length ?? 0} members`)} initials={name.split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()} variant={variant} onBack={() => router.back()} onMenu={() => setInfo((v) => !v)} />
    {info && <ScrollView style={styles.infoScroll} contentContainerStyle={styles.info} keyboardShouldPersistTaps="handled"><Text style={styles.infoTitle}>{variant === 'dm' ? 'Conversation' : 'Members'}</Text>{details?.participants.map((p) => <Text key={p.user_id} style={styles.member}>{p.first_name} {p.last_name}{p.user_id === user?.id ? ' (you)' : ''}{p.group_role === 'ADMIN' ? ' · Admin' : ''}</Text>)}
      {variant !== 'dm' && <>{isOwner && <><TextInput style={styles.input} value={rename} onChangeText={setRename} placeholder="Chat name" maxLength={100} /><Pressable disabled={managementBusy || !rename.trim()} onPress={() => void manage(() => chat.updateName(id!, rename.trim()))}><Text style={styles.link}>Save name</Text></Pressable><Pressable onPress={() => setAdding((value) => !value)}><Text style={styles.link}>{adding ? 'Done adding' : 'Add member'}</Text></Pressable>{adding && <><TextInput style={styles.input} value={memberQuery} onChangeText={setMemberQuery} placeholder="Search school members" />{Boolean(memberQuery.trim()) && candidates.filter((person) => !details?.participants.some((member) => member.user_id === person.id)).slice(0, 20).map((person) => <Pressable key={person.id} disabled={managementBusy} onPress={() => void manage(() => chat.addParticipants(id!, [person.id]))}><Text style={styles.link}>+ {person.first_name} {person.last_name}</Text></Pressable>)}</>}{details?.participants.filter((p) => p.user_id !== user?.id).map((p) => <Pressable key={p.user_id} disabled={managementBusy} onPress={() => Alert.alert('Remove member?', `${p.first_name} ${p.last_name}`, [{ text: 'Cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void manage(() => chat.removeParticipant(id!, p.user_id)) }])}><Text style={styles.danger}>Remove {p.first_name} {p.last_name}</Text></Pressable>)}</>}
      {transferring && <View><Text style={styles.infoTitle}>Choose the new owner</Text>{details?.participants.filter((p) => p.user_id !== user?.id).map((p) => <Pressable key={p.user_id} disabled={managementBusy} onPress={() => Alert.alert('Transfer and leave?', `${p.first_name} ${p.last_name} will own this chat.`, [{ text: 'Cancel' }, { text: 'Transfer', onPress: () => void manage(async () => { await chat.leave(id!, p.user_id); router.back(); }, false) }])}><Text style={styles.link}>{p.first_name} {p.last_name}</Text></Pressable>)}<Pressable onPress={() => setTransferring(false)}><Text style={styles.link}>Cancel</Text></Pressable></View>}
      <Pressable onPress={leave}><Text style={styles.danger}>Leave chat</Text></Pressable></>}
    </ScrollView>}
    {error ? <View style={styles.error}><Text>{error}</Text><Pressable onPress={() => void (messages.length ? older() : load())}><Text style={styles.link}>Retry</Text></Pressable></View> : null}
    {loading ? <ActivityIndicator style={{ marginTop: 30 }} /> : <FlatList ref={list} data={messages} onContentSizeChange={() => { if (scrollToLatest.current) { list.current?.scrollToEnd({ animated: true }); scrollToLatest.current = false; } }} keyExtractor={messageKey} ListHeaderComponent={cursor ? <Pressable onPress={() => void older()} style={styles.older}><Text style={styles.link}>{moreLoading ? 'Loading…' : 'Load earlier messages'}</Text></Pressable> : undefined} ListEmptyComponent={<Text style={styles.empty}>No messages yet</Text>} renderItem={({ item }) => item.message_type === 'SYSTEM' ? <Text style={styles.systemMessage}>{item.content}</Text> : <View style={[styles.bubble, item.sender_id === user?.id ? styles.mine : styles.theirs]}>{details?.type !== 'DIRECT' && item.sender_id !== user?.id && <Text style={styles.sender}>{item.sender_name ?? 'Member'}</Text>}<Text style={styles.content}>{item.content}</Text><Text style={styles.time}>{new Date(item.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}{item.sender_id === user?.id ? item.status === 'failed' ? ' · Failed' : item.status === 'sending' ? ' · Sending' : item.is_read ? ' · Read' : ' · Sent' : ''}</Text>{item.status === 'failed' && <Pressable onPress={() => void send(item)}><Text style={styles.link}>Retry send</Text></Pressable>}</View>} />}
    {canSend ? <View style={styles.composer}><TextInput testID="chat_message_input" style={styles.draft} placeholder="Message" value={draft} onChangeText={onDraft} multiline maxLength={5000} accessibilityLabel="Message" /><Pressable testID="chat_send" accessibilityRole="button" disabled={!draft.trim()} onPress={() => void send()} style={styles.send}><Text style={styles.sendText}>Send</Text></Pressable></View> : <Text style={styles.readOnly}>Only the broadcast owner can post here.</Text>}
  </SafeAreaView></KeyboardAvoidingView>;
}
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#fff' }, bubble: { maxWidth: '82%', padding: 12, borderRadius: 15, marginHorizontal: 12, marginVertical: 4 }, mine: { alignSelf: 'flex-end', backgroundColor: '#d1d5db' }, theirs: { alignSelf: 'flex-start', backgroundColor: '#f3f4f6' }, systemMessage: { alignSelf: 'center', maxWidth: '90%', marginVertical: 8, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: '#f3f4f6', color: '#555', textAlign: 'center', fontSize: 12 }, sender: { fontSize: 12, fontWeight: '700', color: '#176b4d' }, content: { color: '#111', fontSize: 16 }, time: { color: '#555', fontSize: 11, marginTop: 5, alignSelf: 'flex-end' }, older: { alignItems: 'center', padding: 14 }, empty: { textAlign: 'center', color: '#666', marginTop: 40 }, composer: { flexDirection: 'row', alignItems: 'center', padding: 8, gap: 8, borderTopWidth: 1, borderColor: '#e5e7eb' }, draft: { flex: 1, maxHeight: 120, padding: 12, borderRadius: 20, backgroundColor: '#f3f4f6', color: '#111' }, send: { padding: 12, borderRadius: 16, backgroundColor: '#176b4d' }, sendText: { color: '#fff', fontWeight: '700' }, readOnly: { textAlign: 'center', padding: 18, color: '#666' }, error: { padding: 12, backgroundColor: '#fff0eb', flexDirection: 'row', justifyContent: 'space-between' }, link: { color: '#176b4d', fontWeight: '700', paddingVertical: 6 }, infoScroll: { maxHeight: 320, borderBottomWidth: 1, borderColor: '#ddd' }, info: { padding: 16 }, infoTitle: { fontWeight: '700', fontSize: 18 }, member: { paddingVertical: 4 }, input: { backgroundColor: '#f3f4f6', padding: 10, borderRadius: 8 }, danger: { color: '#b42318', paddingVertical: 10, fontWeight: '700' } });
