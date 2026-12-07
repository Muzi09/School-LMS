import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  Search,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react-native';
import { useSession } from '@/lib/session';

type Teacher = {
  id: string;
  name: string;
  department?: string | null;
  designation?: string | null;
  tag?: string | null;
  assigned_wing_ids?: string[];
  working_shifts?: { start_time?: string; end_time?: string }[];
};
type Subject = {
  id: string;
  name: string;
  code?: string | null;
  is_academic: boolean;
  teacher_id?: string | null;
  teacher?: Teacher | null;
  child_subjects?: Subject[];
};
type Section = {
  id: string;
  class_id: string;
  name: string;
  class_teacher_id?: string | null;
  class_teacher?: Teacher | null;
  subjects: Subject[];
};
type SchoolClass = {
  id: string;
  name: string;
  wing_id?: string | null;
  wing_name?: string | null;
  sections: Section[];
};
type Config = {
  completion: { complete: number; total: number; percent: number; issues: string[] };
  classes: SchoolClass[];
};
type Assignment = {
  kind: 'class' | 'subject';
  schoolClass: SchoolClass;
  section: Section;
  subject?: Subject;
  current?: Teacher | null;
};
type Notice = { tone: 'success' | 'warning' | 'error'; text: string } | null;

const colors = {
  ink: '#101828', muted: '#667085', faint: '#98A2B3', line: '#E4E7EC',
  canvas: '#F7F9FC', card: '#FFFFFF', brand: '#176B87', brandSoft: '#E8F6FA',
  green: '#067647', greenSoft: '#ECFDF3', amber: '#B54708', amberSoft: '#FFFAEB',
  red: '#B42318', redSoft: '#FEF3F2',
};

function assignmentCount(section: Section) {
  const subjects = section.subjects.flatMap(subject => subject.child_subjects?.length ? subject.child_subjects : [subject]);
  const required = 1 + subjects.length;
  const complete = Number(Boolean(section.class_teacher_id || section.class_teacher)) +
    subjects.filter(subject => subject.teacher_id || subject.teacher).length;
  return { required, complete, missing: required - complete };
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'ST';
}

export default function ManageSchoolScreen() {
  const { manageSchool } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [config, setConfig] = useState<Config | null>(null);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [assignmentError, setAssignmentError] = useState('');
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [nextConfig, nextTeachers] = await Promise.all([
        manageSchool('/config'),
        manageSchool('/teachers'),
      ]);
      setConfig(nextConfig);
      setTeachers(nextTeachers);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load Manage School.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [manageSchool]);

  useEffect(() => {
    const task = setTimeout(() => void load(), 0);
    return () => clearTimeout(task);
  }, [load]);

  const sections = useMemo(() => (config?.classes ?? []).flatMap(schoolClass =>
    schoolClass.sections.map(section => ({ schoolClass, section, count: assignmentCount(section) }))), [config]);
  const missingTotal = sections.reduce((sum, row) => sum + row.count.missing, 0);
  const visibleSections = sections.filter(({ schoolClass, section, count }) => {
    const haystack = `${schoolClass.name} ${section.name} ${schoolClass.wing_name ?? ''}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase()) && (!attentionOnly || count.missing > 0);
  });

  const candidateTeachers = useMemo(() => {
    if (!assignment) return [];
    const wingId = assignment.schoolClass.wing_id;
    return teachers.filter(teacher => {
      const eligible = !wingId || Boolean(teacher.assigned_wing_ids?.includes(wingId));
      const matches = `${teacher.name} ${teacher.department ?? ''} ${teacher.designation ?? ''}`
        .toLowerCase().includes(pickerQuery.trim().toLowerCase());
      return eligible && matches;
    });
  }, [assignment, pickerQuery, teachers]);

  function openAssignment(next: Assignment) {
    setNotice(null);
    setAssignment(next);
    setSelectedTeacher(next.current ?? null);
    setPickerQuery('');
    setReviewing(false);
    setAssignmentError('');
  }

  function closeAssignment() {
    if (saving) return;
    setAssignment(null);
    setSelectedTeacher(null);
    setReviewing(false);
  }

  async function saveAssignment() {
    if (!assignment || saving) return;
    setSaving(true);
    try {
      const teacherId = selectedTeacher?.id ?? null;
      const path = assignment.kind === 'class'
        ? `/sections/${assignment.section.id}/class-teacher`
        : `/sections/${assignment.section.id}/subjects/${assignment.subject!.id}/teacher`;
      const body = assignment.kind === 'class'
        ? { class_teacher_id: teacherId }
        : { teacher_id: teacherId };
      const result = await manageSchool(path, { method: 'PUT', body: JSON.stringify(body) });
      setAssignment(null);
      setSelectedTeacher(null);
      setReviewing(false);
      setAssignmentError('');
      setNotice(result?.warning?.details
        ? { tone: 'warning', text: result.warning.details }
        : { tone: 'success', text: result?.message ?? 'Assignment updated.' });
      await load(true);
    } catch (e) {
      setAssignmentError(e instanceof Error ? e.message : 'Unable to save this assignment.');
    } finally {
      setSaving(false);
    }
  }

  const assignmentLabel = assignment?.kind === 'class' ? 'Class teacher' : assignment?.subject?.name ?? 'Subject teacher';
  const sectionLabel = assignment ? `${assignment.schoolClass.name}${assignment.section.name ? ` · ${assignment.section.name}` : ''}` : '';

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" hitSlop={10}
          style={styles.iconButton} onPress={() => router.canGoBack() ? router.back() : router.replace('/principal')}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>Manage School</Text>
          <Text style={styles.headerSubtitle}>Teacher assignments</Text>
        </View>
        <View style={styles.iconButton} />
      </View>

      {loading ? <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.brand} accessibilityLabel="Loading school assignments" />
        <Text style={styles.muted}>Loading school assignments…</Text>
      </View> : error && !config ? <View style={styles.center}>
        <AlertCircle size={30} color={colors.red} />
        <Text style={styles.errorTitle}>We couldn’t load Manage School</Text>
        <Text style={styles.centerText}>{error}</Text>
        <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={() => void load()}>
          <Text style={styles.primaryButtonText}>Try again</Text>
        </Pressable>
      </View> : <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.brand} />}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {notice && <View accessibilityLiveRegion="polite" style={[styles.notice,
          notice.tone === 'success' ? styles.noticeSuccess : notice.tone === 'warning' ? styles.noticeWarning : styles.noticeError]}>
          {notice.tone === 'success' ? <CheckCircle2 size={20} color={colors.green} /> : <AlertCircle size={20} color={notice.tone === 'warning' ? colors.amber : colors.red} />}
          <Text style={styles.noticeText}>{notice.text}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" hitSlop={8} onPress={() => setNotice(null)}>
            <X size={18} color={colors.muted} />
          </Pressable>
        </View>}

        <View style={styles.progressCard}>
          <View style={styles.progressTop}>
            <View>
              <Text style={styles.eyebrow}>SCHOOL READINESS</Text>
              <Text style={styles.progressTitle}>{config?.completion.percent ?? 0}% complete</Text>
            </View>
            <View style={[styles.scoreRing, (config?.completion.percent ?? 0) === 100 && styles.scoreRingComplete]}>
              <Text style={styles.scoreText}>{config?.completion.percent ?? 0}%</Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${config?.completion.percent ?? 0}%` }]} />
          </View>
          <Text style={styles.progressMeta}>
            {config?.completion.complete ?? 0} of {config?.completion.total ?? 0} required assignments complete
          </Text>
          <View style={styles.scopeNote}>
            <BookOpen size={18} color={colors.brand} />
            <Text style={styles.scopeText}>Mobile manages class and subject teachers. School structure and timetable publishing stay on the web app.</Text>
          </View>
        </View>

        <View style={styles.metricRow}>
          <Pressable accessibilityRole="button" accessibilityState={{ selected: attentionOnly }}
            style={[styles.metricCard, attentionOnly && styles.metricCardActive]} onPress={() => setAttentionOnly(!attentionOnly)}>
            <View style={styles.metricIconWarning}><AlertCircle size={20} color={colors.amber} /></View>
            <Text style={styles.metricValue}>{missingTotal}</Text>
            <Text style={styles.metricLabel}>Need attention</Text>
          </Pressable>
          <View style={styles.metricCard}>
            <View style={styles.metricIcon}><UsersRound size={20} color={colors.brand} /></View>
            <Text style={styles.metricValue}>{sections.length}</Text>
            <Text style={styles.metricLabel}>Sections</Text>
          </View>
        </View>

        <View style={styles.listHeading}>
          <View>
            <Text style={styles.sectionTitle}>Classes & sections</Text>
            <Text style={styles.sectionSubtitle}>Select a section to manage its teachers</Text>
          </View>
          {attentionOnly && <Pressable onPress={() => setAttentionOnly(false)} hitSlop={8}><Text style={styles.clearText}>Show all</Text></Pressable>}
        </View>
        <View style={styles.searchBox}>
          <Search size={19} color={colors.muted} />
          <TextInput accessibilityLabel="Search classes and sections" style={styles.searchInput}
            placeholder="Search class, section, or wing" placeholderTextColor={colors.faint}
            value={query} onChangeText={setQuery} returnKeyType="search" />
          {!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8} onPress={() => setQuery('')}><X size={18} color={colors.muted} /></Pressable>}
        </View>

        {visibleSections.length ? <View style={styles.sectionList}>{visibleSections.map(({ schoolClass, section, count }) => {
          const isOpen = Boolean(expanded[section.id]);
          const subjects = section.subjects.flatMap(subject => subject.child_subjects?.length ? subject.child_subjects : [subject]);
          return <View key={section.id} style={styles.sectionCard}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={`${schoolClass.name} ${section.name}, ${count.missing} assignments missing`}
              style={styles.sectionCardHeader} onPress={() => setExpanded(current => ({ ...current, [section.id]: !isOpen }))}>
              <View style={[styles.classIcon, count.missing ? styles.classIconWarning : styles.classIconComplete]}>
                <GraduationCap size={21} color={count.missing ? colors.amber : colors.green} />
              </View>
              <View style={styles.sectionCardCopy}>
                <Text style={styles.className}>{schoolClass.name} · {section.name}</Text>
                <Text style={styles.wingName}>{schoolClass.wing_name || 'No wing'} · {count.complete}/{count.required} assigned</Text>
              </View>
              {count.missing ? <View style={styles.missingPill}><Text style={styles.missingPillText}>{count.missing} missing</Text></View>
                : <CheckCircle2 size={21} color={colors.green} />}
              {isOpen ? <ChevronDown size={20} color={colors.muted} /> : <ChevronRight size={20} color={colors.muted} />}
            </Pressable>
            {isOpen && <View style={styles.assignments}>
              <AssignmentRow icon="class" label="Class teacher" teacher={section.class_teacher}
                onPress={() => openAssignment({ kind: 'class', schoolClass, section, current: section.class_teacher })} />
              <View style={styles.groupLabelRow}><Text style={styles.groupLabel}>SUBJECT TEACHERS</Text><Text style={styles.groupCount}>{subjects.length}</Text></View>
              {subjects.map(subject => <AssignmentRow key={subject.id} icon="subject" label={subject.name}
                teacher={subject.teacher} onPress={() => openAssignment({ kind: 'subject', schoolClass, section, subject, current: subject.teacher })} />)}
            </View>}
          </View>;
        })}</View> : <View style={styles.emptyState}>
          <Search size={28} color={colors.faint} />
          <Text style={styles.emptyTitle}>No sections found</Text>
          <Text style={styles.centerText}>{attentionOnly ? 'All visible assignments are complete.' : 'Try a different search.'}</Text>
        </View>}
      </ScrollView>}

      <Modal visible={Boolean(assignment)} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeAssignment}>
        <View style={[styles.modal, { paddingTop: insets.top }]}>
          <View style={styles.modalHeader}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" style={styles.iconButton} onPress={closeAssignment}><X size={22} color={colors.ink} /></Pressable>
            <View style={styles.modalTitleWrap}><Text style={styles.modalTitle}>{reviewing ? 'Review change' : `Assign ${assignmentLabel}`}</Text><Text style={styles.modalSubtitle}>{sectionLabel}</Text></View>
            <View style={styles.iconButton} />
          </View>
          {assignmentError && <View accessibilityLiveRegion="assertive" style={[styles.notice, styles.noticeError, styles.modalError]}>
            <AlertCircle size={20} color={colors.red} /><Text style={styles.noticeText}>{assignmentError}</Text>
          </View>}
          {reviewing ? <ReviewAssignment assignment={assignment} teacher={selectedTeacher} saving={saving}
            onBack={() => setReviewing(false)} onConfirm={() => void saveAssignment()} bottom={insets.bottom} />
          : <View style={styles.modalBody}>
            <View style={styles.searchBox}>
              <Search size={19} color={colors.muted} />
              <TextInput autoFocus accessibilityLabel="Search eligible teachers" style={styles.searchInput}
                placeholder="Search eligible teachers" placeholderTextColor={colors.faint}
                value={pickerQuery} onChangeText={setPickerQuery} />
            </View>
            <Text style={styles.eligibleHint}>Only active academic staff eligible for {assignment?.schoolClass.wing_name || 'this class'} are shown.</Text>
            <ScrollView style={styles.teacherScroll} contentContainerStyle={styles.teacherList} keyboardShouldPersistTaps="handled">
              <TeacherOption teacher={null} selected={!selectedTeacher} onPress={() => setSelectedTeacher(null)} />
              {candidateTeachers.map(teacher => <TeacherOption key={teacher.id} teacher={teacher}
                selected={teacher.id === selectedTeacher?.id} onPress={() => setSelectedTeacher(teacher)} />)}
              {!candidateTeachers.length && <View style={styles.emptyState}><UsersRound size={28} color={colors.faint} /><Text style={styles.emptyTitle}>No eligible teachers found</Text><Text style={styles.centerText}>Check the staff member’s academic status and wing assignment on the web app.</Text></View>}
            </ScrollView>
            <View style={[styles.modalFooter, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              <Pressable accessibilityRole="button" style={styles.primaryButton} onPress={() => setReviewing(true)}>
                <Text style={styles.primaryButtonText}>Review change</Text><ChevronRight size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>}
        </View>
      </Modal>
    </View>
  );
}

function AssignmentRow({ icon, label, teacher, onPress }: { icon: 'class' | 'subject'; label: string; teacher?: Teacher | null; onPress(): void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${teacher?.name ?? 'not assigned'}. Change assignment.`}
    style={styles.assignmentRow} onPress={onPress}>
    <View style={styles.assignmentIcon}>{icon === 'class' ? <UserRound size={18} color={colors.brand} /> : <BookOpen size={18} color={colors.brand} />}</View>
    <View style={styles.assignmentCopy}><Text style={styles.assignmentLabel}>{label}</Text><Text style={[styles.assignmentTeacher, !teacher && styles.unassigned]}>{teacher?.name ?? 'Not assigned'}</Text></View>
    <Text style={styles.changeText}>{teacher ? 'Change' : 'Assign'}</Text><ChevronRight size={18} color={colors.faint} />
  </Pressable>;
}

function TeacherOption({ teacher, selected, onPress }: { teacher: Teacher | null; selected: boolean; onPress(): void }) {
  const shifts = teacher?.working_shifts?.map(shift => `${shift.start_time?.slice(0, 5)}–${shift.end_time?.slice(0, 5)}`).join(', ');
  return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} style={[styles.teacherOption, selected && styles.teacherOptionSelected]} onPress={onPress}>
    <View style={[styles.teacherAvatar, !teacher && styles.removeAvatar]}>{teacher ? <Text style={styles.teacherAvatarText}>{initials(teacher.name)}</Text> : <X size={20} color={colors.red} />}</View>
    <View style={styles.teacherCopy}><Text style={styles.teacherName}>{teacher?.name ?? 'Remove assignment'}</Text><Text style={styles.teacherMeta}>{teacher ? [teacher.designation || teacher.tag || 'Academic staff', shifts].filter(Boolean).join(' · ') : 'Leave this role unassigned'}</Text></View>
    <View style={[styles.radio, selected && styles.radioSelected]}>{selected && <Check size={15} color="#FFFFFF" strokeWidth={3} />}</View>
  </Pressable>;
}

function ReviewAssignment({ assignment, teacher, saving, onBack, onConfirm, bottom }: {
  assignment: Assignment | null; teacher: Teacher | null; saving: boolean; onBack(): void; onConfirm(): void; bottom: number;
}) {
  if (!assignment) return null;
  const oldName = assignment.current?.name ?? 'Unassigned';
  const newName = teacher?.name ?? 'Unassigned';
  const unchanged = (assignment.current?.id ?? null) === (teacher?.id ?? null);
  return <ScrollView contentContainerStyle={[styles.reviewContent, { paddingBottom: bottom + 24 }]}>
    <View style={styles.reviewHero}><View style={styles.reviewIcon}><UserRound size={26} color={colors.brand} /></View><Text style={styles.reviewTitle}>Confirm teacher assignment</Text><Text style={styles.centerText}>Review the change before it is applied to Manage School.</Text></View>
    <View style={styles.reviewCard}>
      <ReviewLine label="Section" value={`${assignment.schoolClass.name} · ${assignment.section.name}`} />
      <ReviewLine label="Assignment" value={assignment.kind === 'class' ? 'Class teacher' : assignment.subject?.name ?? 'Subject teacher'} />
      <ReviewLine label="Current" value={oldName} />
      <ReviewLine label="New" value={newName} strong />
    </View>
    <View style={styles.warningBox}><AlertCircle size={20} color={colors.amber} /><Text style={styles.warningText}>This updates the school draft. Published timetable lessons remain unchanged until a valid timetable is republished on the web app. Any detected scheduling conflict will appear after saving.</Text></View>
    <View style={styles.reviewActions}>
      <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={onBack} disabled={saving}><Text style={styles.secondaryButtonText}>Back</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving || unchanged }} style={[styles.primaryButton, (saving || unchanged) && styles.buttonDisabled]} onPress={onConfirm} disabled={saving || unchanged}>
        {saving ? <ActivityIndicator color="#FFFFFF" /> : <><Text style={styles.primaryButtonText}>{teacher ? 'Confirm assignment' : 'Confirm removal'}</Text><Check size={18} color="#FFFFFF" /></>}
      </Pressable>
    </View>
    {unchanged && <Text accessibilityLiveRegion="polite" style={styles.unchangedText}>Choose a different teacher or go back.</Text>}
  </ScrollView>;
}

function ReviewLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <View style={styles.reviewLine}><Text style={styles.reviewLabel}>{label}</Text><Text style={[styles.reviewValue, strong && styles.reviewValueStrong]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.line },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  headerCopy: { flex: 1, alignItems: 'center' }, headerTitle: { fontSize: 18, fontWeight: '800', color: colors.ink }, headerSubtitle: { fontSize: 12, color: colors.muted, marginTop: 1 },
  content: { padding: 16, gap: 16 }, center: { flex: 1, padding: 28, alignItems: 'center', justifyContent: 'center', gap: 12 }, centerText: { textAlign: 'center', fontSize: 14, lineHeight: 20, color: colors.muted }, muted: { color: colors.muted }, errorTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: 14, borderWidth: 1, padding: 12 }, noticeSuccess: { backgroundColor: colors.greenSoft, borderColor: '#ABEFC6' }, noticeWarning: { backgroundColor: colors.amberSoft, borderColor: '#FEDF89' }, noticeError: { backgroundColor: colors.redSoft, borderColor: '#FECDCA' }, noticeText: { flex: 1, color: colors.ink, fontSize: 13, lineHeight: 19 },
  modalError: { marginHorizontal: 16, marginTop: 12 },
  progressCard: { backgroundColor: colors.card, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: colors.line }, progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, eyebrow: { fontSize: 11, fontWeight: '800', color: colors.brand, letterSpacing: 1 }, progressTitle: { marginTop: 5, fontSize: 24, fontWeight: '800', color: colors.ink }, scoreRing: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.amberSoft, borderWidth: 5, borderColor: '#FEC84B', alignItems: 'center', justifyContent: 'center' }, scoreRingComplete: { backgroundColor: colors.greenSoft, borderColor: '#32D583' }, scoreText: { fontSize: 13, fontWeight: '800', color: colors.ink }, progressTrack: { height: 8, borderRadius: 4, backgroundColor: '#EAECF0', marginTop: 18, overflow: 'hidden' }, progressFill: { height: 8, borderRadius: 4, backgroundColor: colors.brand }, progressMeta: { marginTop: 8, fontSize: 13, color: colors.muted }, scopeNote: { flexDirection: 'row', gap: 9, backgroundColor: colors.brandSoft, borderRadius: 12, padding: 12, marginTop: 16 }, scopeText: { flex: 1, color: '#175CD3', fontSize: 12, lineHeight: 18 },
  metricRow: { flexDirection: 'row', gap: 12 }, metricCard: { flex: 1, minHeight: 122, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14 }, metricCardActive: { borderColor: '#F79009', backgroundColor: colors.amberSoft }, metricIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }, metricIconWarning: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.amberSoft, alignItems: 'center', justifyContent: 'center' }, metricValue: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 9 }, metricLabel: { fontSize: 12, color: colors.muted, marginTop: 1 },
  listHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 4 }, sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.ink }, sectionSubtitle: { fontSize: 12, color: colors.muted, marginTop: 3 }, clearText: { color: colors.brand, fontSize: 13, fontWeight: '700' },
  searchBox: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14 }, searchInput: { flex: 1, fontSize: 15, color: colors.ink, paddingVertical: 12 },
  sectionList: { gap: 12 }, sectionCard: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }, sectionCardHeader: { minHeight: 72, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 }, classIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, classIconWarning: { backgroundColor: colors.amberSoft }, classIconComplete: { backgroundColor: colors.greenSoft }, sectionCardCopy: { flex: 1 }, className: { fontSize: 15, fontWeight: '800', color: colors.ink }, wingName: { fontSize: 12, color: colors.muted, marginTop: 3 }, missingPill: { backgroundColor: colors.amberSoft, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 4 }, missingPillText: { color: colors.amber, fontSize: 10, fontWeight: '800' },
  assignments: { borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 12, paddingBottom: 10 }, groupLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 16, paddingBottom: 6 }, groupLabel: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: .8 }, groupCount: { color: colors.brand, backgroundColor: colors.brandSoft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, overflow: 'hidden', fontSize: 10, fontWeight: '800' }, assignmentRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: '#F2F4F7' }, assignmentIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' }, assignmentCopy: { flex: 1 }, assignmentLabel: { fontSize: 12, color: colors.muted }, assignmentTeacher: { fontSize: 14, color: colors.ink, fontWeight: '700', marginTop: 2 }, unassigned: { color: colors.amber }, changeText: { color: colors.brand, fontSize: 12, fontWeight: '700' },
  emptyState: { alignItems: 'center', justifyContent: 'center', padding: 28, gap: 7, backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line }, emptyTitle: { fontSize: 16, color: colors.ink, fontWeight: '800' },
  modal: { flex: 1, backgroundColor: colors.canvas }, modalHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.line }, modalTitleWrap: { flex: 1, alignItems: 'center' }, modalTitle: { fontSize: 17, fontWeight: '800', color: colors.ink }, modalSubtitle: { fontSize: 12, color: colors.muted, marginTop: 2 }, modalBody: { flex: 1, paddingTop: 14, paddingHorizontal: 16 }, eligibleHint: { fontSize: 12, lineHeight: 18, color: colors.muted, marginVertical: 10 }, teacherScroll: { flex: 1 }, teacherList: { gap: 8, paddingBottom: 16 }, teacherOption: { minHeight: 70, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.line, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 11 }, teacherOptionSelected: { borderColor: colors.brand, backgroundColor: colors.brandSoft }, teacherAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }, removeAvatar: { backgroundColor: colors.redSoft }, teacherAvatarText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' }, teacherCopy: { flex: 1 }, teacherName: { fontSize: 15, color: colors.ink, fontWeight: '700' }, teacherMeta: { fontSize: 12, lineHeight: 17, color: colors.muted, marginTop: 2 }, radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#D0D5DD', alignItems: 'center', justifyContent: 'center' }, radioSelected: { backgroundColor: colors.brand, borderColor: colors.brand }, modalFooter: { paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.card },
  primaryButton: { minHeight: 48, borderRadius: 13, backgroundColor: colors.brand, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }, primaryButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' }, secondaryButton: { minHeight: 48, borderRadius: 13, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' }, secondaryButtonText: { color: colors.ink, fontSize: 15, fontWeight: '700' }, buttonDisabled: { opacity: .45 },
  reviewContent: { padding: 20, gap: 16 }, reviewHero: { alignItems: 'center', gap: 8, paddingVertical: 12 }, reviewIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSoft }, reviewTitle: { fontSize: 20, color: colors.ink, fontWeight: '800' }, reviewCard: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 }, reviewLine: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, borderBottomWidth: 1, borderBottomColor: '#F2F4F7' }, reviewLabel: { fontSize: 13, color: colors.muted }, reviewValue: { flex: 1, textAlign: 'right', fontSize: 14, color: colors.ink }, reviewValueStrong: { fontWeight: '800', color: colors.brand }, warningBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 14, borderRadius: 14, backgroundColor: colors.amberSoft, borderWidth: 1, borderColor: '#FEDF89' }, warningText: { flex: 1, fontSize: 13, lineHeight: 19, color: '#7A2E0E' }, reviewActions: { flexDirection: 'row', gap: 10 }, unchangedText: { textAlign: 'center', color: colors.muted, fontSize: 12 },
});
