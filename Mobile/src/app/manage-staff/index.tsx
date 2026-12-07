import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  Clock3,
  Mail,
  Plus,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react-native';
import { useSession } from '@/lib/session';

type Shift = { start_time: string; end_time: string };
type Wing = { id: string; name: string };
type Staff = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  login_mobile: string;
  is_active: boolean;
  status: string;
  staff_profile: null | {
    roll_no: string;
    gender: number;
    date_of_birth: string;
    tag: string;
    designation?: string | null;
    department?: string | null;
    is_academic: boolean;
    is_non_academic: boolean;
    working_shifts: Shift[];
    assigned_wing_ids: string[];
    assigned_wings: Wing[];
  };
};
type StaffPage = { items: Staff[]; total: number; page: number; total_pages: number };
type Impact = Record<string, unknown[]>;
type Form = {
  first_name: string; last_name: string; email: string; login_mobile: string;
  roll_no: string; gender: number; date_of_birth: string; tag: string; department: string;
  is_academic: boolean; is_non_academic: boolean; assigned_wing_ids: string[]; working_shifts: Shift[];
};
type Screen = 'list' | 'details' | 'form' | 'review' | 'impact' | 'success';

const C = { bg: '#EEF8FE', card: '#FFFFFF', ink: '#111827', muted: '#667085', border: '#E7EAF0', purple: '#6D28D9', purpleSoft: '#EDE9FE', green: '#15803D', greenSoft: '#DCFCE7', amber: '#B45309', amberSoft: '#FEF3C7', red: '#B91C1C', redSoft: '#FEE2E2' };
const EMPTY_FORM: Form = { first_name: '', last_name: '', email: '', login_mobile: '', roll_no: '', gender: 1, date_of_birth: '', tag: 'Teacher', department: '', is_academic: true, is_non_academic: false, assigned_wing_ids: [], working_shifts: [{ start_time: '08:00', end_time: '14:00' }] };
const FILTERS = ['All', 'Active', 'Pending', 'Inactive', 'Academic', 'Non-academic'] as const;

function initials(staff: Staff) { return `${staff.first_name[0] || ''}${staff.last_name[0] || ''}`.toUpperCase(); }
function statusOf(staff: Staff) { return !staff.is_active ? 'Inactive' : staff.status === 'PENDING_ACTIVATION' ? 'Pending' : 'Active'; }
function statusColors(status: string) { return status === 'Active' ? [C.greenSoft, C.green] : status === 'Pending' ? [C.amberSoft, C.amber] : [C.redSoft, C.red]; }
function errorMessage(error: unknown) { return error instanceof Error ? error.message : 'Something went wrong. Please try again.'; }
function staffToForm(staff: Staff): Form {
  const p = staff.staff_profile;
  return { first_name: staff.first_name, last_name: staff.last_name, email: staff.email || '', login_mobile: staff.login_mobile || '', roll_no: p?.roll_no || '', gender: p?.gender || 1, date_of_birth: p?.date_of_birth || '', tag: p?.tag || p?.designation || 'Teacher', department: p?.department || '', is_academic: p?.is_academic ?? true, is_non_academic: p?.is_non_academic ?? false, assigned_wing_ids: p?.assigned_wing_ids || [], working_shifts: p?.working_shifts?.length ? p.working_shifts : [{ start_time: '08:00', end_time: '14:00' }] };
}

export default function ManageStaffScreen() {
  const { staffRequest } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [screen, setScreen] = useState<Screen>('list');
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selected, setSelected] = useState<Staff | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [wings, setWings] = useState<Wing[]>([]);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [optionsError, setOptionsError] = useState('');
  const [optionsReady, setOptionsReady] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [impact, setImpact] = useState<Impact | null>(null);
  const [pendingPayload, setPendingPayload] = useState<Record<string, unknown> | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [success, setSuccess] = useState({ title: '', message: '' });

  const loadOptions = useCallback(async () => {
    setOptionsError('');
    try {
      const config = await staffRequest('/options') as { wings?: Wing[] };
      setWings(config.wings || []);
      setOptionsReady(true);
    } catch {
      setOptionsReady(false);
      setOptionsError('Staff form options are temporarily unavailable. The staff list is still available.');
    }
  }, [staffRequest]);

  const load = useCallback(async (pull = false) => {
    pull ? setRefreshing(true) : setBusy(true);
    setError('');
    const optionsTask = loadOptions();
    try {
      const firstPage = await staffRequest('?page=1&page_size=100') as StaffPage;
      const remainingPages = firstPage.total_pages > 1
        ? await Promise.all(Array.from({ length: firstPage.total_pages - 1 }, (_, index) =>
          staffRequest(`?page=${index + 2}&page_size=100`) as Promise<StaffPage>))
        : [];
      setStaff([...(firstPage.items || []), ...remainingPages.flatMap(page => page.items || [])]);
    } catch (e) { setError(errorMessage(e)); }
    finally { await optionsTask; setBusy(false); setRefreshing(false); }
  }, [loadOptions, staffRequest]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const visible = useMemo(() => staff.filter(item => {
    const text = `${item.first_name} ${item.last_name} ${item.email || ''} ${item.login_mobile} ${item.staff_profile?.roll_no || ''} ${item.staff_profile?.department || ''}`.toLowerCase();
    const matchesQuery = text.includes(query.trim().toLowerCase());
    const status = statusOf(item);
    const matchesFilter = filter === 'All' || status === filter ||
      (filter === 'Academic' && item.staff_profile?.is_academic === true) ||
      (filter === 'Non-academic' && item.staff_profile?.is_non_academic === true);
    return matchesQuery && matchesFilter;
  }), [filter, query, staff]);
  const counts = useMemo(() => ({ Active: staff.filter(s => statusOf(s) === 'Active').length, Pending: staff.filter(s => statusOf(s) === 'Pending').length, Inactive: staff.filter(s => statusOf(s) === 'Inactive').length }), [staff]);

  function goBack() {
    setError(''); setFieldError('');
    if (screen === 'list') return router.canGoBack() ? router.back() : router.replace('/');
    if (screen === 'review') { setScreen('form'); return; }
    if (screen === 'form' || screen === 'impact') { setScreen(selected ? 'details' : 'list'); setImpact(null); return; }
    setScreen('list'); setSelected(null);
  }
  function openDetails(item: Staff) { setSelected(item); setScreen('details'); setError(''); }
  async function openInvite() {
    if (!optionsReady) { setOptionsError('Staff form options must load before inviting staff. Retry and try again.'); return; }
    setSelected(null); setForm(EMPTY_FORM); setFieldError(''); setError(''); setScreen('form');
    try {
      const generated = await staffRequest('/generate-id');
      setForm(value => ({ ...value, roll_no: generated.staff_id || '' }));
    } catch (e) { setError(errorMessage(e)); }
  }
  function openEdit() {
    if (!optionsReady) { setOptionsError('Staff form options must load before editing staff. Retry and try again.'); return; }
    if (selected) { setForm(staffToForm(selected)); setScreen('form'); setError(''); setFieldError(''); }
  }
  function payload() {
    return { first_name: form.first_name.trim(), last_name: form.last_name.trim(), email: form.email.trim(), login_mobile: form.login_mobile.trim(), profile: { roll_no: form.roll_no.trim(), gender: form.gender, date_of_birth: form.date_of_birth.trim(), tag: form.tag.trim() || 'Teacher', designation: form.tag.trim() || 'Teacher', department: form.department.trim() || null, is_academic: form.is_academic, is_non_academic: form.is_non_academic, assigned_wing_ids: form.is_academic ? form.assigned_wing_ids : [], working_shifts: form.working_shifts } };
  }
  function validate() {
    if (!form.first_name.trim() || !form.last_name.trim()) return 'Enter the staff member’s first and last name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return 'Enter a valid sign-in email.';
    if (form.login_mobile.trim().length < 5) return 'Enter a valid mobile number.';
    if (!form.roll_no.trim() || !form.date_of_birth.trim()) return 'Staff ID and date of birth are required.';
    if (!form.is_academic && !form.is_non_academic) return 'Select at least one staff classification.';
    if (form.is_academic && wings.length > 0 && form.assigned_wing_ids.length === 0) return 'Select at least one wing for academic staff.';
    if (form.working_shifts.some(s => !/^\d{2}:\d{2}$/.test(s.start_time) || !/^\d{2}:\d{2}$/.test(s.end_time) || s.start_time >= s.end_time)) return 'Each working shift needs a valid start time before its end time.';
    return '';
  }
  async function submitForm() {
    const invalid = validate(); setFieldError(invalid); if (invalid) return;
    if (!selected) { setScreen('review'); return; }
    setBusy(true); setError('');
    const body = payload();
    try {
      const preview = await staffRequest(`/${selected.id}/impact`, { method: 'POST', body: JSON.stringify(body) }) as Impact;
      if (Object.values(preview).some(items => Array.isArray(items) && items.length > 0)) {
        setImpact(preview); setPendingPayload(body); setDeactivating(false); setScreen('impact');
      } else {
        await staffRequest(`/${selected.id}`, { method: 'PUT', body: JSON.stringify(body) });
        setSuccess({ title: 'Staff updated', message: `${form.first_name.trim()} ${form.last_name.trim()} was updated successfully.` });
        setScreen('success'); await load(true);
      }
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  async function createInvite() {
    setBusy(true); setError('');
    try {
      const result = await staffRequest('', { method: 'POST', body: JSON.stringify(payload()) });
      setSuccess({ title: 'Invitation created', message: result.email_sent ? `A setup invitation was sent to ${form.email.trim()}.` : `The staff account is pending activation. Share the setup link securely: ${result.setup_url}` });
      setScreen('success'); await load(true);
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  async function reviewDeactivation() {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      const preview = await staffRequest(`/${selected.id}/impact`, { method: 'POST', body: JSON.stringify({ is_active: false }) }) as Impact;
      setImpact(preview); setPendingPayload(null); setDeactivating(true); setScreen('impact');
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  async function confirmImpact() {
    if (!selected) return;
    setBusy(true); setError('');
    try {
      if (deactivating) await staffRequest(`/${selected.id}/status`, { method: 'PATCH', body: JSON.stringify({ is_active: false }) });
      else await staffRequest(`/${selected.id}`, { method: 'PUT', body: JSON.stringify(pendingPayload) });
      setSuccess({ title: deactivating ? 'Account deactivated' : 'Staff updated', message: deactivating ? 'Additional grants were cleared. Published lessons remain visible until the timetable is revised.' : 'The changes were saved. Affected timetable work is ready for Principal review.' });
      setScreen('success'); await load(true);
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  }
  async function reactivate() {
    if (!selected) return;
    Alert.alert('Reactivate account?', 'The account returns with View only access and Manage Staff off.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reactivate', onPress: async () => { setBusy(true); try { await staffRequest(`/${selected.id}/status`, { method: 'PATCH', body: JSON.stringify({ is_active: true }) }); setSuccess({ title: 'Account reactivated', message: 'The staff member has baseline access. The Principal can configure additional access separately.' }); setScreen('success'); await load(true); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } } },
    ]);
  }
  async function resend() {
    if (!selected) return; setBusy(true); setError('');
    try { const result = await staffRequest(`/${selected.id}/resend-setup`, { method: 'POST' }); Alert.alert('Invitation refreshed', result.email_sent ? 'A new setup email was sent.' : `Share this link securely:\n${result.setup_url}`); }
    catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  const title = screen === 'list' ? 'Manage Staff' : screen === 'details' ? 'Staff details' : screen === 'form' ? (selected ? 'Edit staff' : 'Invite staff') : screen === 'review' ? 'Review invitation' : screen === 'impact' ? 'Review affected duties' : 'Complete';
  return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" style={styles.iconButton} onPress={goBack}><ArrowLeft size={23} color={C.ink} /></Pressable><Text style={styles.headerTitle}>{title}</Text>{screen === 'list' ? <Pressable accessibilityRole="button" accessibilityLabel="Invite staff" accessibilityState={{ disabled: !optionsReady }} disabled={!optionsReady} style={[styles.iconButton, styles.addButton, !optionsReady && styles.disabled]} onPress={() => void openInvite()}><Plus size={22} color="#fff" /></Pressable> : <View style={styles.iconButton} />}</View>
      {!!error && <View style={styles.errorBanner}><AlertTriangle size={18} color={C.red} /><Text style={styles.errorText}>{error}</Text><Pressable onPress={() => setError('')}><X size={18} color={C.red} /></Pressable></View>}
      {!!optionsError && <View style={styles.optionsBanner}><AlertTriangle size={18} color={C.amber} /><Text style={styles.optionsText}>{optionsError}</Text><Pressable accessibilityRole="button" onPress={() => void loadOptions()}><Text style={styles.retryText}>Retry</Text></Pressable></View>}
      {screen === 'list' && <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} />} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.summary}><Summary value={counts.Active} label="Active" color={C.green} /><Divider /><Summary value={counts.Pending} label="Pending" color={C.amber} /><Divider /><Summary value={counts.Inactive} label="Inactive" color={C.red} /></View>
        <View style={styles.search}><Search size={18} color={C.muted} /><TextInput accessibilityLabel="Search staff" value={query} onChangeText={setQuery} placeholder="Name, staff ID, email or department" placeholderTextColor="#98A2B3" style={styles.searchInput} /></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>{FILTERS.map(item => <Pressable key={item} onPress={() => setFilter(item)} style={[styles.chip, filter === item && styles.chipActive]}><Text style={[styles.chipText, filter === item && styles.chipTextActive]}>{item}</Text></Pressable>)}</ScrollView>
        {busy && !refreshing ? <ActivityIndicator style={styles.loader} color={C.purple} /> : visible.length ? visible.map(item => { const status = statusOf(item); const colors = statusColors(status); return <Pressable key={item.id} accessibilityRole="button" onPress={() => openDetails(item)} style={styles.staffCard}><View style={styles.avatar}><Text style={styles.avatarText}>{initials(item)}</Text></View><View style={styles.staffMeta}><Text style={styles.staffName}>{item.first_name} {item.last_name}</Text><Text style={styles.staffSub}>{item.staff_profile?.roll_no || 'No staff ID'} · {item.staff_profile?.tag || 'Staff'}</Text><Text style={styles.staffSub}>{item.staff_profile?.department || (item.staff_profile?.is_academic ? 'Academic' : 'Non-academic')}</Text></View><View style={[styles.status, { backgroundColor: colors[0] }]}><Text style={[styles.statusText, { color: colors[1] }]}>{status}</Text></View><ChevronRight size={18} color="#98A2B3" /></Pressable>; }) : <Empty search={!!query || filter !== 'All'} onInvite={() => void openInvite()} />}
      </ScrollView>}
      {screen === 'details' && selected && <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileCard}><View style={[styles.avatar, styles.largeAvatar]}><Text style={[styles.avatarText, styles.largeAvatarText]}>{initials(selected)}</Text></View><Text style={styles.profileName}>{selected.first_name} {selected.last_name}</Text><StatusPill staff={selected} /><Text style={styles.profileRole}>{selected.staff_profile?.tag || 'Staff'}{selected.staff_profile?.department ? ` · ${selected.staff_profile.department}` : ''}</Text></View>
        <Section title="Account"><Detail label="Staff ID" value={selected.staff_profile?.roll_no || '—'} /><Detail label="Sign-in email" value={selected.email || '—'} /><Detail label="Mobile" value={selected.login_mobile || '—'} /></Section>
        <Section title="School assignment"><Detail label="Classification" value={[selected.staff_profile?.is_academic && 'Academic', selected.staff_profile?.is_non_academic && 'Non-academic'].filter(Boolean).join(' & ') || '—'} /><Detail label="Eligible wings" value={selected.staff_profile?.assigned_wings?.map(w => w.name).join(', ') || 'School-wide'} /><Detail label="Working shifts" value={selected.staff_profile?.working_shifts?.map(s => `${s.start_time}–${s.end_time}`).join(', ') || 'Not set'} /></Section>
        <Pressable disabled={!optionsReady} accessibilityState={{ disabled: !optionsReady }} style={[styles.primaryButton, !optionsReady && styles.disabled]} onPress={openEdit}><Text style={styles.primaryButtonText}>Edit staff</Text></Pressable>
        {selected.status === 'PENDING_ACTIVATION' && selected.is_active && <Pressable style={styles.secondaryButton} onPress={() => void resend()}><Send size={17} color={C.purple} /><Text style={styles.secondaryButtonText}>Resend invitation</Text></Pressable>}
        {selected.is_active ? <Pressable style={styles.dangerButton} onPress={() => void reviewDeactivation()}><Text style={styles.dangerButtonText}>Deactivate account</Text></Pressable> : <Pressable style={styles.primaryButton} onPress={reactivate}><Text style={styles.primaryButtonText}>Reactivate account</Text></Pressable>}
      </ScrollView>}
      {screen === 'form' && <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FormSection title="1. Identity"><Field label="First name" value={form.first_name} onChange={value => setForm({ ...form, first_name: value })} /><Field label="Last name" value={form.last_name} onChange={value => setForm({ ...form, last_name: value })} /><Field label="Sign-in email" value={form.email} onChange={value => setForm({ ...form, email: value })} keyboard="email-address" /><Field label="Mobile number" value={form.login_mobile} onChange={value => setForm({ ...form, login_mobile: value })} keyboard="phone-pad" /></FormSection>
        <FormSection title="2. Employment"><Field label="Staff ID" value={form.roll_no} onChange={value => setForm({ ...form, roll_no: value })} editable={!!selected} /><Field label="Date of birth (YYYY-MM-DD)" value={form.date_of_birth} onChange={value => setForm({ ...form, date_of_birth: value })} /><Field label="Designation" value={form.tag} onChange={value => setForm({ ...form, tag: value })} /><Field label="Department" value={form.department} onChange={value => setForm({ ...form, department: value })} /><Text style={styles.fieldLabel}>Gender</Text><View style={styles.choiceRow}>{[['Male', 1], ['Female', 2], ['Other', 3]].map(([label, value]) => <Pressable key={value} onPress={() => setForm({ ...form, gender: Number(value) })} style={[styles.choice, form.gender === value && styles.choiceActive]}><Text style={[styles.choiceText, form.gender === value && styles.choiceTextActive]}>{label}</Text></Pressable>)}</View><Toggle label="Academic staff" value={form.is_academic} onChange={value => setForm({ ...form, is_academic: value })} /><Toggle label="Non-academic staff" value={form.is_non_academic} onChange={value => setForm({ ...form, is_non_academic: value })} /></FormSection>
        {form.is_academic && wings.length > 0 && <FormSection title="3. Eligible wings"><View style={styles.choiceRow}>{wings.map(wing => { const active = form.assigned_wing_ids.includes(wing.id); return <Pressable key={wing.id} onPress={() => setForm({ ...form, assigned_wing_ids: active ? form.assigned_wing_ids.filter(id => id !== wing.id) : [...form.assigned_wing_ids, wing.id] })} style={[styles.choice, active && styles.choiceActive]}>{active && <Check size={14} color="#fff" />}<Text style={[styles.choiceText, active && styles.choiceTextActive]}>{wing.name}</Text></Pressable>; })}</View></FormSection>}
        <FormSection title={`${form.is_academic && wings.length ? '4' : '3'}. Working hours`}>{form.working_shifts.map((shift, index) => <View key={index} style={styles.shift}><Clock3 size={18} color={C.purple} /><View style={styles.shiftFields}><Field label={`Shift ${index + 1} start`} value={shift.start_time} onChange={value => { const shifts = [...form.working_shifts]; shifts[index] = { ...shift, start_time: value }; setForm({ ...form, working_shifts: shifts }); }} /><Field label={`Shift ${index + 1} end`} value={shift.end_time} onChange={value => { const shifts = [...form.working_shifts]; shifts[index] = { ...shift, end_time: value }; setForm({ ...form, working_shifts: shifts }); }} /></View>{form.working_shifts.length > 1 && <Pressable onPress={() => setForm({ ...form, working_shifts: form.working_shifts.filter((_, i) => i !== index) })}><X size={20} color={C.red} /></Pressable>}</View>)}<Pressable style={styles.linkButton} onPress={() => setForm({ ...form, working_shifts: [...form.working_shifts, { start_time: '14:00', end_time: '17:00' }] })}><Plus size={17} color={C.purple} /><Text style={styles.linkText}>Add another shift</Text></Pressable></FormSection>
        {!!fieldError && <Text accessibilityLiveRegion="polite" style={styles.validation}>{fieldError}</Text>}
        <Pressable disabled={busy} style={[styles.primaryButton, busy && styles.disabled]} onPress={() => void submitForm()}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{selected ? 'Review changes' : 'Review and invite'}</Text>}</Pressable>
      </ScrollView>}
      {screen === 'review' && <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profileCard}><View style={[styles.avatar, styles.largeAvatar]}><Text style={[styles.avatarText, styles.largeAvatarText]}>{`${form.first_name[0] || ''}${form.last_name[0] || ''}`.toUpperCase()}</Text></View><Text style={styles.profileName}>{form.first_name.trim()} {form.last_name.trim()}</Text><View style={[styles.status, { backgroundColor: C.amberSoft }]}><Text style={[styles.statusText, { color: C.amber }]}>Pending Activation</Text></View><Text style={styles.profileRole}>{form.tag.trim() || 'Staff'}{form.department.trim() ? ` · ${form.department.trim()}` : ''}</Text></View>
        <Section title="Account"><Detail label="Staff ID" value={form.roll_no.trim()} /><Detail label="Sign-in email" value={form.email.trim()} /><Detail label="Mobile" value={form.login_mobile.trim()} /></Section>
        <Section title="School assignment"><Detail label="Classification" value={[form.is_academic && 'Academic', form.is_non_academic && 'Non-academic'].filter(Boolean).join(' & ')} /><Detail label="Eligible wings" value={form.is_academic ? wings.filter(wing => form.assigned_wing_ids.includes(wing.id)).map(wing => wing.name).join(', ') || 'School-wide' : 'Not applicable'} /><Detail label="Working shifts" value={form.working_shifts.map(shift => `${shift.start_time}–${shift.end_time}`).join(', ')} /></Section>
        <View style={styles.warningCard}><Mail size={23} color={C.amber} /><View style={styles.flex}><Text style={styles.warningTitle}>Ready to invite</Text><Text style={styles.warningText}>The account remains Pending Activation until the staff member completes setup. Permissions are managed separately by the Principal.</Text></View></View>
        <Pressable style={styles.secondaryButton} onPress={() => setScreen('form')}><Text style={styles.secondaryButtonText}>Back to editing</Text></Pressable>
        <Pressable disabled={busy} style={[styles.primaryButton, busy && styles.disabled]} onPress={() => void createInvite()}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>Send invitation</Text>}</Pressable>
      </ScrollView>}
      {screen === 'impact' && selected && <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.warningCard}><AlertTriangle size={25} color={C.amber} /><View style={styles.flex}><Text style={styles.warningTitle}>{deactivating ? 'Deactivation requires review' : 'These changes affect school duties'}</Text><Text style={styles.warningText}>Published lesson details stay visible until a revised timetable is published.</Text>{deactivating && <Text style={styles.warningText}>Deactivation also clears every additional access grant immediately.</Text>}</View></View>
        {impact && Object.entries(impact).filter(([, items]) => Array.isArray(items) && items.length).map(([group, items]) => <Section key={group} title={group.replaceAll('_', ' ')}>{items.map((item, index) => <View key={index} style={styles.impactItem}><Text style={styles.impactText}>{typeof item === 'string' ? item : formatImpact(item)}</Text></View>)}</Section>)}
        {impact && !Object.values(impact).some(items => Array.isArray(items) && items.length) && <Section title="No scheduled impact"><Text style={styles.bodyText}>No current duty or lesson was found, but deactivation will still remove the staff member’s access.</Text></Section>}
        {!!error && <Text style={styles.validation}>{error}</Text>}
        <Pressable style={styles.secondaryButton} onPress={() => { setScreen(deactivating ? 'details' : 'form'); setImpact(null); }}><Text style={styles.secondaryButtonText}>{deactivating ? 'Cancel deactivation' : 'Go back and edit'}</Text></Pressable>
        <Pressable disabled={busy} style={[deactivating ? styles.dangerSolid : styles.primaryButton, busy && styles.disabled]} onPress={() => void confirmImpact()}>{busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryButtonText}>{deactivating ? 'Deactivate account' : 'Confirm changes'}</Text>}</Pressable>
      </ScrollView>}
      {screen === 'success' && <View style={styles.successPage}><View style={styles.successIcon}><Check size={34} color="#fff" /></View><Text style={styles.successTitle}>{success.title}</Text><Text style={styles.successMessage}>{success.message}</Text><Pressable style={styles.primaryButton} onPress={() => { setScreen('list'); setSelected(null); setSuccess({ title: '', message: '' }); }}><Text style={styles.primaryButtonText}>Return to Manage Staff</Text></Pressable></View>}
    </View>
  </KeyboardAvoidingView>;
}

function formatImpact(value: unknown) { if (!value || typeof value !== 'object') return String(value); const item = value as Record<string, unknown>; return [item.section || item.class_name, item.subject || item.duty, item.day, item.start_time && item.end_time ? `${item.start_time}–${item.end_time}` : null, item.reason].filter(Boolean).join(' · ') || JSON.stringify(item); }
function Summary({ value, label, color }: { value: number; label: string; color: string }) { return <View style={styles.summaryItem}><Text style={[styles.summaryValue, { color }]}>{value}</Text><Text style={styles.summaryLabel}>{label}</Text></View>; }
function Divider() { return <View style={styles.divider} />; }
function StatusPill({ staff }: { staff: Staff }) { const status = statusOf(staff); const colors = statusColors(status); return <View style={[styles.status, { backgroundColor: colors[0] }]}><Text style={[styles.statusText, { color: colors[1] }]}>{status}</Text></View>; }
function Section({ title, children }: { title: string; children: ReactNode }) { return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>; }
function FormSection({ title, children }: { title: string; children: ReactNode }) { return <View style={styles.section}><Text style={styles.formSectionTitle}>{title}</Text>{children}</View>; }
function Detail({ label, value }: { label: string; value: string }) { return <View style={styles.detail}><Text style={styles.detailLabel}>{label}</Text><Text style={styles.detailValue}>{value}</Text></View>; }
function Field({ label, value, onChange, keyboard, editable = true }: { label: string; value: string; onChange(value: string): void; keyboard?: 'email-address' | 'phone-pad'; editable?: boolean }) { return <View style={styles.field}><Text style={styles.fieldLabel}>{label}</Text><TextInput accessibilityLabel={label} value={value} editable={editable} onChangeText={onChange} keyboardType={keyboard} autoCapitalize={keyboard === 'email-address' ? 'none' : 'sentences'} style={[styles.input, !editable && styles.inputDisabled]} placeholderTextColor="#98A2B3" /></View>; }
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange(value: boolean): void }) { return <View style={styles.toggle}><Text style={styles.toggleLabel}>{label}</Text><Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ false: '#D0D5DD', true: '#C4B5FD' }} thumbColor={value ? C.purple : '#fff'} /></View>; }
function Empty({ search, onInvite }: { search: boolean; onInvite(): void }) { return <View style={styles.empty}><Users size={34} color={C.purple} /><Text style={styles.emptyTitle}>{search ? 'No matching staff' : 'No staff added yet'}</Text><Text style={styles.emptyText}>{search ? 'Try a different search or filter.' : 'Invite the first staff member to get started.'}</Text>{!search && <Pressable style={styles.linkButton} onPress={onInvite}><Plus size={17} color={C.purple} /><Text style={styles.linkText}>Invite staff</Text></Pressable>}</View>; }

const styles = StyleSheet.create({
  flex: { flex: 1 }, page: { flex: 1, backgroundColor: C.bg }, header: { minHeight: 62, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, headerTitle: { fontSize: 19, fontWeight: '800', color: C.ink }, iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, addButton: { backgroundColor: C.ink }, content: { padding: 18, paddingBottom: 80, gap: 14 }, errorBanner: { marginHorizontal: 18, marginBottom: 8, borderRadius: 14, padding: 12, backgroundColor: C.redSoft, flexDirection: 'row', alignItems: 'center', gap: 9 }, errorText: { color: C.red, fontSize: 13, fontWeight: '600', flex: 1 }, optionsBanner: { marginHorizontal: 18, marginBottom: 8, borderRadius: 14, padding: 12, backgroundColor: C.amberSoft, flexDirection: 'row', alignItems: 'center', gap: 9 }, optionsText: { color: '#92400E', fontSize: 12.5, fontWeight: '600', flex: 1 }, retryText: { color: C.amber, fontSize: 13, fontWeight: '900' }, summary: { backgroundColor: C.card, borderRadius: 18, padding: 16, flexDirection: 'row', borderWidth: 1, borderColor: C.border }, summaryItem: { flex: 1, alignItems: 'center' }, summaryValue: { fontSize: 23, fontWeight: '900' }, summaryLabel: { fontSize: 11, color: C.muted, marginTop: 3, fontWeight: '600' }, divider: { width: 1, height: 38, backgroundColor: C.border }, search: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: 14, paddingHorizontal: 13, minHeight: 48, gap: 9 }, searchInput: { flex: 1, color: C.ink, fontSize: 14 }, chips: { gap: 8 }, chip: { borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.border, paddingHorizontal: 16, paddingVertical: 9 }, chipActive: { backgroundColor: C.ink, borderColor: C.ink }, chipText: { fontSize: 13, color: C.muted, fontWeight: '700' }, chipTextActive: { color: '#fff' }, loader: { marginTop: 42 }, staffCard: { padding: 13, borderRadius: 17, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, flexDirection: 'row', alignItems: 'center', gap: 10 }, avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: C.purple }, avatarText: { color: '#fff', fontSize: 14, fontWeight: '800' }, staffMeta: { flex: 1 }, staffName: { color: C.ink, fontWeight: '800', fontSize: 15 }, staffSub: { color: C.muted, fontSize: 11.5, marginTop: 2 }, status: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 9, alignSelf: 'center' }, statusText: { fontSize: 10.5, fontWeight: '800' }, profileCard: { alignItems: 'center', backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.border, padding: 22, gap: 8 }, largeAvatar: { width: 68, height: 68, borderRadius: 34 }, largeAvatarText: { fontSize: 20 }, profileName: { fontSize: 21, fontWeight: '900', color: C.ink }, profileRole: { fontSize: 13, color: C.muted, textAlign: 'center' }, section: { padding: 16, borderRadius: 18, backgroundColor: C.card, borderWidth: 1, borderColor: C.border, gap: 12 }, sectionTitle: { fontSize: 13, fontWeight: '900', color: C.purple, textTransform: 'capitalize' }, formSectionTitle: { fontSize: 15, fontWeight: '900', color: C.ink }, detail: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }, detailLabel: { fontSize: 12, color: C.muted }, detailValue: { fontSize: 12.5, color: C.ink, fontWeight: '700', textAlign: 'right', flex: 1 }, primaryButton: { minHeight: 50, borderRadius: 14, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 }, primaryButtonText: { color: '#fff', fontWeight: '800', fontSize: 14 }, secondaryButton: { minHeight: 49, borderRadius: 14, backgroundColor: C.purpleSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, flexDirection: 'row', gap: 8 }, secondaryButtonText: { color: C.purple, fontWeight: '800', fontSize: 14 }, dangerButton: { minHeight: 49, borderRadius: 14, backgroundColor: C.redSoft, alignItems: 'center', justifyContent: 'center' }, dangerButtonText: { color: C.red, fontWeight: '800', fontSize: 14 }, dangerSolid: { minHeight: 50, borderRadius: 14, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.55 }, field: { gap: 6 }, fieldLabel: { fontSize: 12, fontWeight: '700', color: C.muted }, input: { minHeight: 47, borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 12, paddingHorizontal: 13, color: C.ink, backgroundColor: '#fff', fontSize: 14 }, inputDisabled: { backgroundColor: '#F2F4F7', color: C.muted }, choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, choice: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 12, borderWidth: 1, borderColor: C.border, paddingHorizontal: 13, backgroundColor: '#fff' }, choiceActive: { backgroundColor: C.purple, borderColor: C.purple }, choiceText: { color: C.muted, fontWeight: '700', fontSize: 12 }, choiceTextActive: { color: '#fff' }, toggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, toggleLabel: { fontSize: 14, color: C.ink, fontWeight: '700' }, shift: { flexDirection: 'row', alignItems: 'center', gap: 10 }, shiftFields: { flex: 1, gap: 10 }, linkButton: { alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 }, linkText: { color: C.purple, fontWeight: '800', fontSize: 13 }, validation: { color: C.red, fontSize: 13, fontWeight: '700', textAlign: 'center' }, warningCard: { borderRadius: 18, padding: 16, backgroundColor: C.amberSoft, flexDirection: 'row', gap: 12 }, warningTitle: { color: '#92400E', fontWeight: '900', fontSize: 15 }, warningText: { color: '#92400E', fontSize: 12.5, lineHeight: 18, marginTop: 4 }, bodyText: { color: C.muted, fontSize: 13, lineHeight: 19 }, impactItem: { borderLeftWidth: 3, borderLeftColor: C.amber, paddingLeft: 11, paddingVertical: 4 }, impactText: { fontSize: 13, lineHeight: 19, color: C.ink }, successPage: { flex: 1, justifyContent: 'center', padding: 24, gap: 15, alignItems: 'stretch' }, successIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }, successTitle: { fontSize: 23, fontWeight: '900', color: C.ink, textAlign: 'center' }, successMessage: { fontSize: 14, lineHeight: 21, color: C.muted, textAlign: 'center', marginBottom: 8 }, empty: { marginTop: 28, padding: 24, borderRadius: 18, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, alignItems: 'center', gap: 7 }, emptyTitle: { fontSize: 16, fontWeight: '900', color: C.ink }, emptyText: { fontSize: 13, color: C.muted, textAlign: 'center' },
});
