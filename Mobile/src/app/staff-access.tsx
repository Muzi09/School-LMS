import { useEffect, useState } from 'react';
import { Button, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSession } from '@/lib/session';

type Person = { id: string; name: string; staff_id: string; status: 'ACTIVE' | 'PENDING_ACTIVATION'; timetable_level: number; manage_staff: boolean; access_version: number };
const levels = ['View only', 'Print and export', 'Full management, including publication'];

export default function StaffAccess() {
  const { staffAccess } = useSession();
  const [people, setPeople] = useState<Person[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Person | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(true);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setBusy(true);
    staffAccess('').then(rows => { if (active) setPeople(rows); })
      .catch(e => { if (active) setMessage(e.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [staffAccess, reload]);
  async function save() {
    if (!selected || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const updated: Person = await staffAccess('/' + selected.id, { method: 'PUT',
        body: JSON.stringify({ timetable_level: selected.timetable_level, manage_staff: selected.manage_staff,
          access_version: selected.access_version }) });
      setPeople(list => list.map(p => p.id === updated.id ? updated : p));
      setSelected(null);
      setMessage('Access saved for ' + updated.name + '.');
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Unable to save access.'); }
    finally { setBusy(false); }
  }
  const matches = people.filter(p => (p.name + ' ' + p.staff_id).toLowerCase().includes(search.trim().toLowerCase()));
  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
    {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
    {busy && <Text>Working…</Text>}
    {selected ? <>
      <Text style={styles.title}>{selected.name}</Text>
      {selected.status === 'PENDING_ACTIVATION' && <Text>Pending Activation · Saved permissions apply at first sign-in.</Text>}
      <Text>Timetable access across all wings. Extra tools are available on the web.</Text>
      {levels.map((label, index) => <Pressable accessibilityRole="radio" key={label} disabled={busy}
        accessibilityState={{ checked: selected.timetable_level === index }} style={styles.row}
        onPress={() => setSelected({ ...selected, timetable_level: index })}>
        <Text>{selected.timetable_level === index ? '●' : '○'}  {label}</Text>
      </Pressable>)}
      <View style={styles.switch}><Text>Manage staff accounts</Text><Switch accessibilityLabel="Manage staff accounts"
        value={selected.manage_staff} disabled={busy} onValueChange={value => setSelected({ ...selected, manage_staff: value })} /></View>
      <Button title="Save access" disabled={busy} onPress={save} />
      <Button title="Back to staff" disabled={busy} onPress={() => { setSelected(null); setMessage(''); setReload(n => n + 1); }} />
    </> : <>
      <TextInput accessibilityLabel="Find staff" placeholder="Search by name or staff ID" style={styles.row} value={search} onChangeText={setSearch} />
      {matches.map(p => <Pressable accessibilityRole="button" style={styles.row} key={p.id}
        onPress={() => { setMessage(''); setSelected(p); }}><Text>{p.name} · {p.staff_id}</Text>
        {p.status === 'PENDING_ACTIVATION' && <Text>Pending Activation</Text>}</Pressable>)}
      {!busy && matches.length === 0 && <Text>No matching staff.</Text>}
      <Button title="Refresh staff" disabled={busy} onPress={() => { setMessage(''); setReload(n => n + 1); }} />
    </>}
  </ScrollView>;
}
const styles = StyleSheet.create({
  page: { padding: 20, gap: 14 }, title: { fontSize: 22, fontWeight: '600' },
  row: { borderWidth: 1, borderColor: '#a8b2bc', padding: 14, borderRadius: 10 },
  switch: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
