import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import ChatListItem from './ChatListItem';
import { useChat, type ChatUser, type Conversation } from '@/lib/chat';

const nameOf = (user: ChatUser) => `${user.first_name} ${user.last_name}`.trim();
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const routeFor = (item: Conversation) => item.type === 'DIRECT' ? '/chat-detail' : item.type === 'GROUP' ? '/group-chat' : '/broadcast-channel';
type Mode = 'DIRECT' | 'GROUP' | 'BROADCAST';

export default function ChatInboxScreen() {
  const router = useRouter();
  const { conversations, loading, error, refresh, searchUsers, createDirect, createGroup, createBroadcast } = useChat();
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'GROUP' | 'BROADCAST'>('ALL');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<Mode | null>(null);
  const [users, setUsers] = useState<ChatUser[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [groupName, setGroupName] = useState('');
  const [busy, setBusy] = useState(false);
  const [pickerError, setPickerError] = useState('');
  useEffect(() => {
    if (!mode) return;
    let active = true;
    const timer = setTimeout(() => searchUsers(query).then((result) => { if (active) { setUsers(result); setPickerError(''); } }).catch((cause) => { if (active) setPickerError(cause instanceof Error ? cause.message : 'Could not find users.'); }), 250);
    return () => { active = false; clearTimeout(timer); };
  }, [mode, query, searchUsers]);
  const visible = useMemo(() => conversations.filter((item) => {
    const label = item.type === 'DIRECT' && item.other_participant ? nameOf(item.other_participant) : item.name ?? '';
    return (filter === 'ALL' || filter === 'UNREAD' && item.unread_count > 0 || filter === item.type)
      && (!query || label.toLowerCase().includes(query.toLowerCase()));
  }), [conversations, filter, query]);
  const open = (item: Conversation) => router.push({ pathname: routeFor(item), params: { id: item.id } } as never);
  const create = async () => {
    if (!mode || !selected.length || mode !== 'DIRECT' && !groupName.trim()) return;
    setBusy(true); setPickerError('');
    try {
      const item = mode === 'DIRECT' ? await createDirect(selected[0]) : mode === 'GROUP'
        ? await createGroup(groupName.trim(), selected) : await createBroadcast(groupName.trim(), selected);
      setMode(null); setSelected([]); setGroupName(''); setQuery(''); open(item);
    } catch (cause) { setPickerError(cause instanceof Error ? cause.message : 'Could not create chat.'); }
    finally { setBusy(false); }
  };
  return <SafeAreaView testID="chat_inbox" style={styles.root} edges={['top']}>
    <View style={styles.header}><Text style={styles.title}>Chats</Text><Pressable testID="chat_new_direct" accessibilityRole="button" onPress={() => { setMode('DIRECT'); setQuery(''); }}><Text style={styles.action}>New chat</Text></Pressable></View>
    <TextInput style={styles.search} placeholder="Search chats" value={mode ? '' : query} onChangeText={setQuery} accessibilityLabel="Search chats" />
    <View style={styles.filters}>{(['ALL', 'UNREAD', 'GROUP', 'BROADCAST'] as const).map((option) => <Pressable key={option} style={[styles.chip, filter === option && styles.chipOn]} onPress={() => setFilter(option)}><Text style={filter === option ? styles.chipTextOn : styles.chipText}>{option === 'ALL' ? 'All' : option === 'UNREAD' ? 'Unread' : option === 'GROUP' ? 'Groups' : 'Broadcasts'}</Text></Pressable>)}</View>
    {error ? <View style={styles.notice}><Text>{error}</Text><Pressable onPress={() => void refresh()}><Text style={styles.action}>Retry</Text></Pressable></View> : null}
    {loading && !conversations.length ? <ActivityIndicator style={{ marginTop: 30 }} /> : <FlatList data={visible} keyExtractor={(item) => item.id} refreshing={loading} onRefresh={() => void refresh()} ListEmptyComponent={<Text style={styles.empty}>{query || filter !== 'ALL' ? 'No matching chats' : 'No conversations yet. Start a chat.'}</Text>} renderItem={({ item }) => {
      const label = item.type === 'DIRECT' && item.other_participant ? nameOf(item.other_participant) : item.name ?? 'Chat';
      return <ChatListItem id={item.id} name={label} subtitle={item.type === 'DIRECT' ? item.other_participant?.role_name ?? 'Direct message' : `${item.participant_count} members`} preview={item.last_message?.content ?? 'No messages yet'} time={item.last_message ? new Date(item.last_message.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''} unread={item.unread_count} initials={initials(label)} variant={item.type === 'DIRECT' ? 'dm' : item.type === 'GROUP' ? 'group' : 'broadcast'} online={item.other_participant?.is_online} onPress={() => open(item)} />;
    }} />}
    <View style={styles.footer}><Pressable onPress={() => { setMode('GROUP'); setQuery(''); }}><Text style={styles.action}>New group</Text></Pressable><Pressable onPress={() => { setMode('BROADCAST'); setQuery(''); }}><Text style={styles.action}>New broadcast</Text></Pressable></View>
    <Modal visible={!!mode} animationType="slide" onRequestClose={() => { setMode(null); setSelected([]); setGroupName(''); setQuery(''); }}><SafeAreaView style={styles.root}><View style={styles.header}><Pressable onPress={() => { setMode(null); setSelected([]); setGroupName(''); setQuery(''); }}><Text style={styles.action}>Cancel</Text></Pressable><Text style={styles.title}>{mode === 'DIRECT' ? 'New chat' : mode === 'GROUP' ? 'New group' : 'New broadcast'}</Text></View>
      {mode !== 'DIRECT' && <TextInput style={styles.search} placeholder="Name" maxLength={100} value={groupName} onChangeText={setGroupName} accessibilityLabel="Conversation name" />}
      <TextInput testID="chat_user_search" style={styles.search} placeholder="Find school members" value={query} onChangeText={setQuery} accessibilityLabel="Find school members" />
      {pickerError ? <View style={styles.notice}><Text>{pickerError}</Text><Pressable onPress={() => { setQuery((q) => q + ' '); }}><Text style={styles.action}>Retry</Text></Pressable></View> : null}
      <ScrollView>{users.map((person) => <Pressable key={person.id} style={styles.user} onPress={() => { if (mode === 'DIRECT') setSelected([person.id]); else setSelected((current) => current.includes(person.id) ? current.filter((id) => id !== person.id) : [...current, person.id]); }}><Text style={styles.userName}>{nameOf(person)}</Text><Text>{selected.includes(person.id) ? '✓' : person.role_name ?? ''}</Text></Pressable>)}</ScrollView>
      <Pressable style={[styles.primary, (busy || !selected.length || mode !== 'DIRECT' && !groupName.trim()) && styles.disabled]} disabled={busy || !selected.length || mode !== 'DIRECT' && !groupName.trim()} onPress={() => void create()}><Text style={styles.primaryText}>{busy ? 'Creating…' : 'Continue'}</Text></Pressable>
    </SafeAreaView></Modal>
  </SafeAreaView>;
}
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#fff' }, header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 }, title: { fontSize: 24, fontWeight: '700', color: '#111' }, action: { color: '#176b4d', fontWeight: '700' }, search: { marginHorizontal: 16, marginBottom: 12, padding: 12, backgroundColor: '#f3f4f6', borderRadius: 12, color: '#111' }, filters: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 10 }, chip: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 15, backgroundColor: '#f3f4f6' }, chipOn: { backgroundColor: '#176b4d' }, chipText: { color: '#333' }, chipTextOn: { color: '#fff' }, notice: { padding: 16, gap: 8, backgroundColor: '#fff0eb' }, empty: { textAlign: 'center', marginTop: 48, color: '#666' }, footer: { flexDirection: 'row', justifyContent: 'space-around', padding: 16, borderTopWidth: 1, borderColor: '#eee' }, user: { padding: 18, borderBottomWidth: 1, borderColor: '#eee', flexDirection: 'row', justifyContent: 'space-between' }, userName: { color: '#111', fontWeight: '600' }, primary: { margin: 16, padding: 15, backgroundColor: '#176b4d', alignItems: 'center', borderRadius: 12 }, disabled: { opacity: .45 }, primaryText: { color: '#fff', fontWeight: '700' } });
