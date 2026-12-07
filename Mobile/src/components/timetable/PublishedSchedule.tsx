import { useCallback, useRef, useState } from 'react';
import { Button, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';

type Mode = 'Live' | 'Class-wise' | 'Teacher-wise' | "Today's Schedule";
type Lesson = { subject: string; teacher_id: string | null; teacher: string | null; room: string | null };
type Slot = { wing_id: string; section_id: string; section_name: string; period_id: string; day: string; start: string; end: string;
  label: string; kind: string; lessons: Lesson[] };
export type Edition = { published: false } | { published: true; id: string; version: number; slots: Slot[]; wings?: { id: string; name: string }[] };
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const browseModes: Mode[] = ['Class-wise', 'Teacher-wise'];

export function PublishedSchedule({ initialMode, inline = false }: { initialMode: Mode; inline?: boolean }) {
  const { publishedTimetable, user } = useSession();
  const router = useRouter();
  const [mode, setMode] = useState(initialMode);
  const [filter, setFilter] = useState('');
  const [selectedWing, setSelectedWing] = useState<string | null>(null);
  const isBrowser = initialMode === 'Class-wise' || initialMode === 'Teacher-wise';
  const [edition, setEdition] = useState<Edition | null>(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(new Date());
  const request = useRef(0);
  const insets = useSafeAreaInsets();
  const refresh = useCallback(async () => {
    const id = ++request.current;
    setNow(new Date());
    try {
      const next = await publishedTimetable();
      if (id === request.current) { setEdition(next); setError(''); }
    } catch (e) {
      if (id === request.current) setError(e instanceof Error ? e.message : 'Could not load the timetable.');
    }
  }, [publishedTimetable]);
  useFocusEffect(useCallback(() => {
    void refresh();
    const timer = setInterval(refresh, 30000);
    return () => { clearInterval(timer); request.current++; };
  }, [refresh]));
  const parts = Object.fromEntries(clock.formatToParts(now).map(p => [p.type, p.value]));
  const day = parts.weekday.toUpperCase();
  const time = parts.hour + ':' + parts.minute;
  const term = filter.trim().toLowerCase();
  const groups = new Map<string, { slot: Slot; lessons: Lesson[] }[]>();
  const wings = edition?.published ? edition.wings ?? [] : [];
  const activeWing = wings.some(wing => wing.id === selectedWing) ? selectedWing : null;
  if (edition?.published) for (const slot of edition.slots) {
    if (activeWing && slot.wing_id !== activeWing) continue;
    if (mode === 'Live' && (slot.day !== day || slot.start > time || slot.end <= time)) continue;
    if (mode === "Today's Schedule" && slot.day !== day) continue;
    const lessons = mode === "Today's Schedule" ? slot.lessons.filter(l => l.teacher_id === user?.id) : slot.lessons;
    if (mode === "Today's Schedule" && !lessons.length) continue;
    const add = (key: string, items: Lesson[]) => {
      if (term && ![key, slot.section_name, ...items.map(l => [l.subject,l.teacher,l.room].join(' '))].join(' ').toLowerCase().includes(term)) return;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ slot, lessons: items });
    };
    if (mode === 'Teacher-wise') {
      for (const lesson of lessons) add(lesson.teacher || 'Teacher needed', [lesson]);
    } else add(mode === "Today's Schedule" ? parts.weekday : slot.section_name, lessons);
  }
  const body = <View style={styles.panel}>
    {!inline && <Pressable accessibilityRole="button" accessibilityLabel="Back to home"
      onPress={() => router.dismissTo(user?.role === 1 ? '/principal' : '/teacher')} style={styles.back}>
      <Text style={styles.backText}>‹  Home</Text>
    </Pressable>}
    <View style={styles.heading}><Text accessibilityRole="header" style={styles.title}>{inline ? "Today's Schedule" : isBrowser ? 'Published timetable' : 'Live timetable'}</Text>
      <Button title="Refresh" onPress={refresh}/></View>
    {isBrowser && <View style={styles.tabs}>{browseModes.map(value => <Pressable key={value} accessibilityRole="button"
      accessibilityState={{ selected: mode === value }} onPress={() => { setMode(value); setFilter(''); }}
      style={[styles.tab, value === mode && styles.selected]}><Text>{value}</Text></Pressable>)}</View>}
    {error ? <Text accessibilityRole="alert">{error}</Text> : !edition ? <Text>Loading timetable…</Text> :
      !edition.published ? <Text>No timetable has been published yet.</Text> : <>
        <Text>Version {edition.version}{mode === 'Live' ? ' · ' + parts.weekday + ' ' + time + ' IST' : ''}</Text>
        {!inline && wings.length > 0 && <View style={styles.tabs}>
          {[{ id: null, name: 'All wings' }, ...wings].map(wing => <Pressable key={wing.id ?? 'all'}
            accessibilityRole="button" accessibilityState={{ selected: activeWing === wing.id }}
            onPress={() => setSelectedWing(wing.id)} style={[styles.tab, activeWing === wing.id && styles.selected]}>
            <Text>{wing.name}</Text>
          </Pressable>)}
        </View>}
        {!inline && mode !== "Today's Schedule" && <TextInput style={styles.tab} accessibilityLabel="Search timetable"
          placeholder="Find a class, teacher or subject" value={filter} onChangeText={setFilter}/>}
        {!groups.size && <Text>{mode === "Today's Schedule" ? 'You have no classes today.' : mode === 'Live' && !term ? 'No periods in progress.' : 'No matching periods.'}</Text>}
        {Array.from(groups, ([key, rows]) => <View key={key} style={styles.group}>
          <Text style={styles.groupTitle}>{key}</Text>
          {rows.map(({ slot, lessons }, index) => <View key={slot.section_id + slot.day + slot.period_id + index} style={styles.row}>
            <Text>{slot.day} · {slot.start}–{slot.end} · {slot.label}</Text>
            {lessons.length ? lessons.map((l, i) => <Text key={i}>{[slot.section_name, l.subject, l.teacher || 'Teacher needed', l.room].filter(Boolean).join(' · ')}</Text>)
              : <Text>{slot.kind === 'CLASS' ? 'Unassigned' : slot.label}</Text>}
          </View>)}
        </View>)}
      </>}
  </View>;
  return inline ? body : <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20, paddingHorizontal: 16 }}>{body}</ScrollView>;
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#EEF8FE' },
  back: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  backText: { color: '#176485', fontWeight: '600', fontSize: 16 },
  panel: { gap: 12, padding: 16, backgroundColor: '#fff', borderRadius: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontWeight: '700', fontSize: 20 }, tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tab: { padding: 10, borderWidth: 1, borderColor: '#b6c2ca', borderRadius: 9 },
  selected: { backgroundColor: '#d6ecff' }, group: { gap: 6 }, groupTitle: { fontSize: 16, fontWeight: '600' },
  row: { paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#bbc5ce' },
});
