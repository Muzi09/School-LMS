import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
  TextInput,
  ScrollView,
} from 'react-native';
import {
  BookOpen,
  User,
  MapPin,
  Clock,
  ChevronDown,
  X,
  GraduationCap,
  Sparkles,
  ChevronLeft,
  Search,
  Check,
  Users,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import {
  PeriodSlot,
  TimetableCellData,
  TeacherCellData,
  ClassOption,
  TeacherOption,
  DAYS,
  SECTION_1_PERIODS,
  SECTION_2_PERIODS,
  CLASS_OPTIONS,
  TEACHER_OPTIONS,
  getClassTimetable,
  getTeacherTimetable,
} from '@/data/timetableData';

// ─── Color & Design Tokens ───────────────────────────────────────────
const COLORS = {
  surface: '#f9f9ff',
  surfaceLow: '#f3f3f9',
  surfaceLowest: '#ffffff',
  surfaceContainer: '#edecef',
  surfaceHigh: '#e8e7ee',
  text: '#191b20',
  textMuted: '#707884',
  outline: '#c3c6cf',
  primary: '#000000',
  primaryContainer: '#d1e4ff',
  secondary: '#575e6c',
  tertiary: '#ad2274',
  onPrimary: '#ffffff',
  activeDot: '#22c55e',
  blue: '#0284C7',
  blueLight: '#E0F2FE',
  purple: '#7C3AED',
  purpleLight: '#F3E8FF',
};

export type TimetableGridProps = {
  initialMode?: 'class' | 'teacher';
  defaultClassId?: string;
  defaultTeacherId?: string;
};

export function TimetableGrid({
  initialMode = 'class',
  defaultClassId = '10-A',
  defaultTeacherId = 't-priya',
}: TimetableGridProps) {
  const router = useRouter();

  // Mode: View timetable by Class OR by Teacher ("one at a time")
  const [activeMode, setActiveMode] = useState<'class' | 'teacher'>(initialMode);

  // Selected Class & Section
  const [selectedClass, setSelectedClass] = useState<ClassOption>(
    () => CLASS_OPTIONS.find((c) => c.id === defaultClassId) || CLASS_OPTIONS[0]
  );

  // Selected Teacher
  const [selectedTeacher, setSelectedTeacher] = useState<TeacherOption>(
    () => TEACHER_OPTIONS.find((t) => t.id === defaultTeacherId) || TEACHER_OPTIONS[0]
  );

  // Modals state
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);

  // Search inputs
  const [classSearchQuery, setClassSearchQuery] = useState('');
  const [teacherSearchQuery, setTeacherSearchQuery] = useState('');

  // Selected cell detail bottom sheet
  const [selectedClassCell, setSelectedClassCell] = useState<{
    day: string;
    period: PeriodSlot;
    cellData: TimetableCellData;
  } | null>(null);

  const [selectedTeacherCell, setSelectedTeacherCell] = useState<{
    day: string;
    period: PeriodSlot;
    cellData: TeacherCellData;
  } | null>(null);

  // Current day name for highlight
  const currentDayName = useMemo(() => {
    const dayIndex = new Date().getDay(); // 0 is Sun, 1 is Mon...
    if (dayIndex >= 1 && dayIndex <= 6) {
      return DAYS[dayIndex - 1];
    }
    return 'Mon';
  }, []);

  // Timetable matrices
  const classTimetableMatrix = useMemo(() => {
    return getClassTimetable(selectedClass.id);
  }, [selectedClass.id]);

  const teacherTimetableMatrix = useMemo(() => {
    return getTeacherTimetable(selectedTeacher);
  }, [selectedTeacher]);

  // Filtered lists for modals
  const filteredClasses = useMemo(() => {
    const q = classSearchQuery.trim().toLowerCase();
    if (!q) return CLASS_OPTIONS;
    return CLASS_OPTIONS.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.section.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.classTeacher.toLowerCase().includes(q) ||
        c.room.toLowerCase().includes(q)
    );
  }, [classSearchQuery]);

  const filteredTeachers = useMemo(() => {
    const q = teacherSearchQuery.trim().toLowerCase();
    if (!q) return TEACHER_OPTIONS;
    return TEACHER_OPTIONS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q) ||
        t.cabin.toLowerCase().includes(q)
    );
  }, [teacherSearchQuery]);

  // Handler: Selecting a Class
  const handleSelectClass = (cls: ClassOption) => {
    setSelectedClass(cls);
    setActiveMode('class');
    setIsClassModalOpen(false);
    setClassSearchQuery('');
  };

  // Handler: Selecting a Teacher
  const handleSelectTeacher = (tch: TeacherOption) => {
    setSelectedTeacher(tch);
    setActiveMode('teacher');
    setIsTeacherModalOpen(false);
    setTeacherSearchQuery('');
  };

  const isClassMode = activeMode === 'class';

  // Helper renderer for a single Timetable Section (7 rows * 6 columns total)
  const renderTableSection = (periods: PeriodSlot[]) => {
    return (
      <View style={styles.sectionContainer}>
        <View style={styles.tableMatrix}>
          {/* ── ROW 0: Header Row ── */}
          <View style={styles.headerRow}>
            {/* Top-Left Corner Header Cell */}
            <View style={[styles.cell, styles.cornerHeaderCell]}>
              <Text style={styles.cornerHeaderLabel}>DAY</Text>
            </View>

            {/* 5 Period Header Cells */}
            {periods.map((period) => (
              <View key={period.id} style={[styles.cell, styles.periodHeaderCell]}>
                <View style={styles.periodNumeralBadge}>
                  <Text style={styles.periodNumeralText}>{period.numeral}</Text>
                </View>
                <Text style={styles.periodTimeText} numberOfLines={1}>
                  {period.time}
                </Text>
              </View>
            ))}
          </View>

          {/* ── ROWS 1 - 6: Day Rows (Mon to Sat) ── */}
          {DAYS.map((day) => {
            const isToday = day === currentDayName;

            return (
              <View
                key={day}
                style={[
                  styles.dataRow,
                  isToday && styles.todayRow,
                ]}
              >
                {/* Header Column: Day Name */}
                <View
                  style={[
                    styles.cell,
                    styles.dayHeaderCell,
                    isToday && styles.todayDayHeaderCell,
                  ]}
                >
                  <Text
                    style={[
                      styles.dayHeaderLabel,
                      isToday && styles.todayDayHeaderLabel,
                    ]}
                  >
                    {day}
                  </Text>
                </View>

                {/* 5 Period Data Cells */}
                {periods.map((period) => {
                  if (isClassMode) {
                    const cellData = classTimetableMatrix[day]?.[period.id];

                    if (!cellData) {
                      return (
                        <View key={period.id} style={[styles.cell, styles.emptyDataCell]}>
                          <Text style={styles.emptyText}>-</Text>
                        </View>
                      );
                    }

                    return (
                      <TouchableOpacity
                        key={period.id}
                        activeOpacity={0.75}
                        style={[styles.cell, styles.dataCell]}
                        onPress={() => setSelectedClassCell({ day, period, cellData })}
                      >
                        {/* Subject Tag */}
                        <View style={[styles.subjectTag, { backgroundColor: cellData.badgeBg }]}>
                          <Text
                            style={[styles.subjectTagText, { color: cellData.badgeFg }]}
                            numberOfLines={1}
                          >
                            {cellData.shortSubject || cellData.subject}
                          </Text>
                        </View>

                        {/* Teacher Name */}
                        <Text style={styles.teacherText} numberOfLines={1}>
                          {cellData.teacher.replace('Dr. ', '').replace('Mrs. ', '').replace('Mr. ', '').replace('Ms. ', '')}
                        </Text>
                      </TouchableOpacity>
                    );
                  } else {
                    // Teacher Mode
                    const cellData = teacherTimetableMatrix[day]?.[period.id];

                    if (!cellData) {
                      return (
                        <View key={period.id} style={[styles.cell, styles.emptyDataCell]}>
                          <Text style={styles.emptyText}>-</Text>
                        </View>
                      );
                    }

                    return (
                      <TouchableOpacity
                        key={period.id}
                        activeOpacity={0.75}
                        style={[styles.cell, styles.dataCell]}
                        onPress={() => setSelectedTeacherCell({ day, period, cellData })}
                      >
                        {/* Class Badge */}
                        <View style={[styles.classBadge, { backgroundColor: cellData.badgeBg }]}>
                          <Text
                            style={[styles.classBadgeText, { color: cellData.badgeFg }]}
                            numberOfLines={1}
                          >
                            {cellData.className}
                          </Text>
                        </View>

                        {/* Subject / Room */}
                        <Text style={styles.subjectText} numberOfLines={1}>
                          {cellData.shortSubject || cellData.subject}
                        </Text>
                        <Text style={styles.roomText} numberOfLines={1}>
                          {cellData.room}
                        </Text>
                      </TouchableOpacity>
                    );
                  }
                })}
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      {/* ── Top Header Bar ──────────────────────────────────────── */}
      <View style={styles.header}>
        <View style={styles.titleColumn}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel="Go back"
          >
            <ChevronLeft size={22} color={COLORS.text} strokeWidth={2.5} />
          </TouchableOpacity>
          <Text style={styles.title} numberOfLines={1}>
            Timetable
          </Text>
        </View>

        {/* Mode Switcher Segment Pills (Class vs Teacher) */}
        <View style={styles.segmentContainer}>
          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.segmentBtn, isClassMode && styles.segmentBtnActive]}
            onPress={() => setActiveMode('class')}
            accessibilityLabel="Switch to Class Timetable"
          >
            <GraduationCap
              size={13}
              color={isClassMode ? COLORS.onPrimary : COLORS.secondary}
              strokeWidth={2.2}
            />
            <Text style={[styles.segmentText, isClassMode && styles.segmentTextActive]}>
              Class
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.segmentBtn, !isClassMode && styles.segmentBtnActive]}
            onPress={() => setActiveMode('teacher')}
            accessibilityLabel="Switch to Teacher Timetable"
          >
            <User
              size={13}
              color={!isClassMode ? COLORS.onPrimary : COLORS.secondary}
              strokeWidth={2.2}
            />
            <Text style={[styles.segmentText, !isClassMode && styles.segmentTextActive]}>
              Teacher
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Dropdown Selectors Bar (Class Dropdown & Searchable Teacher Dropdown) ── */}
      <View style={styles.dropdownBar}>
        {/* Dropdown 1: Class Selector */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={[
            styles.dropdownBtn,
            isClassMode ? styles.dropdownBtnHighlight : styles.dropdownBtnNormal,
          ]}
          onPress={() => {
            setIsClassModalOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Select Class, current: ${selectedClass.label} ${selectedClass.section}`}
        >
          <View style={styles.dropdownBtnInner}>
            <GraduationCap
              size={15}
              color={isClassMode ? COLORS.text : COLORS.secondary}
              strokeWidth={2.2}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.dropdownBtnLabel}>Class</Text>
              <Text style={styles.dropdownBtnValue} numberOfLines={1}>
                {selectedClass.label} · {selectedClass.section}
              </Text>
            </View>
            <ChevronDown size={14} color={COLORS.secondary} strokeWidth={2.2} />
          </View>
        </TouchableOpacity>

        {/* Dropdown 2: Teacher Selector (Searchable Dropdown) */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={[
            styles.dropdownBtn,
            !isClassMode ? styles.dropdownBtnHighlight : styles.dropdownBtnNormal,
          ]}
          onPress={() => {
            setIsTeacherModalOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Select Teacher, current: ${selectedTeacher.name}`}
        >
          <View style={styles.dropdownBtnInner}>
            <User
              size={15}
              color={!isClassMode ? COLORS.text : COLORS.secondary}
              strokeWidth={2.2}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.dropdownBtnLabel}>Teacher</Text>
              <Text style={styles.dropdownBtnValue} numberOfLines={1}>
                {selectedTeacher.name}
              </Text>
            </View>
            <ChevronDown size={14} color={COLORS.secondary} strokeWidth={2.2} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── Main Viewport (Fixed single-screen layout, 10 periods total) ── */}
      <View style={styles.mainContainer}>
        {/* Section 1: Morning Session (Lectures I to V) */}
        {renderTableSection(SECTION_1_PERIODS)}

        {/* Section 2: Afternoon Session (Lectures VI to X) */}
        {renderTableSection(SECTION_2_PERIODS)}
      </View>

      {/* ── Class & Section Switcher Modal (Searchable) ────────── */}
      <Modal
        visible={isClassModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsClassModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalOverlay}
          onPress={() => setIsClassModalOpen(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Select Class & Section</Text>
                <Text style={styles.modalSubtitle}>Choose a class to view its scheduled timetable</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsClassModalOpen(false)}
              >
                <X size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Class Search Input Box */}
            <View style={styles.searchContainer}>
              <Search size={16} color={COLORS.textMuted} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search class or section (e.g. 10-A, Grade 9)..."
                placeholderTextColor={COLORS.textMuted}
                value={classSearchQuery}
                onChangeText={setClassSearchQuery}
                autoCorrect={false}
              />
              {classSearchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setClassSearchQuery('')}>
                  <X size={16} color={COLORS.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Class List */}
            <ScrollView style={styles.optionsListScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.classList}>
                {filteredClasses.map((item) => {
                  const isSelected = item.id === selectedClass.id;

                  return (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.8}
                      style={[
                        styles.classOptionCard,
                        isSelected && styles.classOptionSelected,
                      ]}
                      onPress={() => handleSelectClass(item)}
                    >
                      <View
                        style={[
                          styles.classOptionIcon,
                          isSelected && { backgroundColor: 'rgba(255,255,255,0.2)' },
                        ]}
                      >
                        <GraduationCap
                          size={18}
                          color={isSelected ? COLORS.onPrimary : COLORS.primary}
                        />
                      </View>

                      <View style={styles.classOptionInfo}>
                        <Text
                          style={[
                            styles.classOptionTitle,
                            isSelected && styles.classOptionTitleSelected,
                          ]}
                        >
                          {item.label} ({item.section})
                        </Text>
                        <Text
                          style={[
                            styles.classOptionSub,
                            isSelected && styles.classOptionSubSelected,
                          ]}
                        >
                          Class Teacher: {item.classTeacher} · {item.room}
                        </Text>
                      </View>

                      {isSelected && (
                        <View style={styles.selectedCheck}>
                          <Check size={14} color={COLORS.onPrimary} strokeWidth={2.5} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}

                {filteredClasses.length === 0 && (
                  <View style={styles.emptySearchWrap}>
                    <Text style={styles.emptySearchText}>
                      No classes found matching "{classSearchQuery}"
                    </Text>
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── Teacher Selection Modal (Searchable Dropdown) ──────── */}
      <Modal
        visible={isTeacherModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsTeacherModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalOverlay}
          onPress={() => setIsTeacherModalOpen(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Select Teacher</Text>
                <Text style={styles.modalSubtitle}>
                  Search timetable for any faculty across departments
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsTeacherModalOpen(false)}
              >
                <X size={18} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Teacher Search Input Box */}
            <View style={styles.searchContainer}>
              <Search size={16} color={COLORS.textMuted} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search teacher by name, subject, or cabin..."
                placeholderTextColor={COLORS.textMuted}
                value={teacherSearchQuery}
                onChangeText={setTeacherSearchQuery}
                autoCorrect={false}
                autoFocus
              />
              {teacherSearchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setTeacherSearchQuery('')}>
                  <X size={16} color={COLORS.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Count indicator */}
            <View style={styles.resultCountRow}>
              <Text style={styles.resultCountText}>
                {filteredTeachers.length} faculty members available
              </Text>
            </View>

            {/* Teachers List */}
            <ScrollView style={styles.optionsListScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.classList}>
                {filteredTeachers.map((teacher) => {
                  const isSelected = teacher.id === selectedTeacher.id;

                  return (
                    <TouchableOpacity
                      key={teacher.id}
                      activeOpacity={0.8}
                      style={[
                        styles.teacherOptionCard,
                        isSelected && styles.teacherOptionSelected,
                      ]}
                      onPress={() => handleSelectTeacher(teacher)}
                    >
                      {/* Initials Avatar */}
                      <View
                        style={[
                          styles.teacherAvatar,
                          {
                            backgroundColor: isSelected
                              ? 'rgba(255,255,255,0.25)'
                              : teacher.avatarBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.teacherAvatarText,
                            isSelected && { color: COLORS.onPrimary },
                          ]}
                        >
                          {teacher.initials}
                        </Text>
                      </View>

                      {/* Teacher Details */}
                      <View style={styles.classOptionInfo}>
                        <Text
                          style={[
                            styles.classOptionTitle,
                            isSelected && styles.classOptionTitleSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {teacher.name}
                        </Text>
                        <Text
                          style={[
                            styles.classOptionSub,
                            isSelected && styles.classOptionSubSelected,
                          ]}
                          numberOfLines={1}
                        >
                          {teacher.subject} · {teacher.department}
                        </Text>
                        <Text
                          style={[
                            styles.teacherCabinText,
                            isSelected && { color: 'rgba(255,255,255,0.85)' },
                          ]}
                          numberOfLines={1}
                        >
                          Office: {teacher.cabin}
                        </Text>
                      </View>

                      {isSelected && (
                        <View style={styles.selectedCheck}>
                          <Check size={14} color={COLORS.onPrimary} strokeWidth={2.5} />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}

                {filteredTeachers.length === 0 && (
                  <View style={styles.emptySearchWrap}>
                    <Text style={styles.emptySearchText}>
                      No teachers found matching "{teacherSearchQuery}"
                    </Text>
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ── Class Period Detail Bottom Sheet ──────────────────── */}
      <Modal
        visible={Boolean(selectedClassCell)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedClassCell(null)}
      >
        {selectedClassCell && (
          <TouchableOpacity
            activeOpacity={1}
            style={styles.modalOverlay}
            onPress={() => setSelectedClassCell(null)}
          >
            <View style={styles.detailSheet} onStartShouldSetResponder={() => true}>
              <View style={styles.modalDragHandle} />

              <View style={styles.detailHeader}>
                <View style={styles.detailHeaderLeft}>
                  <View
                    style={[
                      styles.detailCategoryPill,
                      { backgroundColor: selectedClassCell.cellData.badgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.detailCategoryText,
                        { color: selectedClassCell.cellData.badgeFg },
                      ]}
                    >
                      {selectedClassCell.cellData.shortSubject}
                    </Text>
                  </View>

                  <Text style={styles.detailDayText}>
                    {selectedClassCell.day} · Period {selectedClassCell.period.numeral}
                  </Text>
                </View>

                <TouchableOpacity onPress={() => setSelectedClassCell(null)}>
                  <X size={20} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={styles.detailSubjectTitle}>
                {selectedClassCell.cellData.subject}
              </Text>

              <View style={styles.detailMetaCard}>
                <View style={styles.detailMetaRow}>
                  <Clock size={16} color={COLORS.secondary} />
                  <Text style={styles.detailMetaLabel}>Time Slot:</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedClassCell.period.time} (Period {selectedClassCell.period.numeral})
                  </Text>
                </View>

                <View style={styles.detailMetaDivider} />

                <View style={styles.detailMetaRow}>
                  <GraduationCap size={16} color={COLORS.secondary} />
                  <Text style={styles.detailMetaLabel}>Class & Sec:</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedClass.label} ({selectedClass.section})
                  </Text>
                </View>

                <View style={styles.detailMetaDivider} />

                <View style={styles.detailMetaRow}>
                  <User size={16} color={COLORS.secondary} />
                  <Text style={styles.detailMetaLabel}>Teacher:</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedClassCell.cellData.teacher}
                  </Text>
                </View>

                <View style={styles.detailMetaDivider} />

                <View style={styles.detailMetaRow}>
                  <MapPin size={16} color={COLORS.secondary} />
                  <Text style={styles.detailMetaLabel}>Location:</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedClassCell.cellData.room}
                  </Text>
                </View>
              </View>

              {selectedClassCell.cellData.note ? (
                <View style={styles.noteBox}>
                  <BookOpen size={15} color={COLORS.tertiary} />
                  <Text style={styles.noteText}>{selectedClassCell.cellData.note}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.closeSheetBtn}
                onPress={() => setSelectedClassCell(null)}
              >
                <Text style={styles.closeSheetBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}
      </Modal>

      {/* ── Teacher Period Detail Bottom Sheet ────────────────── */}
      <Modal
        visible={Boolean(selectedTeacherCell)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedTeacherCell(null)}
      >
        {selectedTeacherCell && (
          <TouchableOpacity
            activeOpacity={1}
            style={styles.modalOverlay}
            onPress={() => setSelectedTeacherCell(null)}
          >
            <View style={styles.detailSheet} onStartShouldSetResponder={() => true}>
              <View style={styles.modalDragHandle} />

              <View style={styles.detailHeader}>
                <View style={styles.detailHeaderLeft}>
                  <View
                    style={[
                      styles.detailCategoryPill,
                      { backgroundColor: selectedTeacherCell.cellData.badgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.detailCategoryText,
                        { color: selectedTeacherCell.cellData.badgeFg },
                      ]}
                    >
                      {selectedTeacherCell.cellData.className}
                    </Text>
                  </View>

                  <Text style={styles.detailDayText}>
                    {selectedTeacherCell.day} · Period {selectedTeacherCell.period.numeral}
                  </Text>
                </View>

                <TouchableOpacity onPress={() => setSelectedTeacherCell(null)}>
                  <X size={20} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={styles.detailSubjectTitle}>
                {selectedTeacherCell.cellData.subject}
              </Text>

              <View style={styles.detailMetaCard}>
                <View style={styles.detailMetaRow}>
                  <Clock size={16} color={COLORS.secondary} />
                  <Text style={styles.detailMetaLabel}>Time Slot:</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedTeacherCell.period.time} ({selectedTeacherCell.period.numeral})
                  </Text>
                </View>

                <View style={styles.detailMetaDivider} />

                <View style={styles.detailMetaRow}>
                  <User size={16} color={COLORS.secondary} />
                  <Text style={styles.detailMetaLabel}>Faculty:</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedTeacher.name} ({selectedTeacher.department})
                  </Text>
                </View>

                <View style={styles.detailMetaDivider} />

                <View style={styles.detailMetaRow}>
                  <GraduationCap size={16} color={COLORS.secondary} />
                  <Text style={styles.detailMetaLabel}>Assigned Class:</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedTeacherCell.cellData.fullClass}
                  </Text>
                </View>

                <View style={styles.detailMetaDivider} />

                <View style={styles.detailMetaRow}>
                  <MapPin size={16} color={COLORS.secondary} />
                  <Text style={styles.detailMetaLabel}>Room / Venue:</Text>
                  <Text style={styles.detailMetaValue}>
                    {selectedTeacherCell.cellData.room}
                  </Text>
                </View>

                {selectedTeacherCell.cellData.totalStudents > 0 ? (
                  <>
                    <View style={styles.detailMetaDivider} />
                    <View style={styles.detailMetaRow}>
                      <Users size={16} color={COLORS.secondary} />
                      <Text style={styles.detailMetaLabel}>Roster Count:</Text>
                      <Text style={styles.detailMetaValue}>
                        {selectedTeacherCell.cellData.totalStudents} Students
                      </Text>
                    </View>
                  </>
                ) : null}
              </View>

              {selectedTeacherCell.cellData.note ? (
                <View style={styles.noteBox}>
                  <BookOpen size={15} color={COLORS.tertiary} />
                  <Text style={styles.noteText}>{selectedTeacherCell.cellData.note}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.85}
                style={styles.closeSheetBtn}
                onPress={() => setSelectedTeacherCell(null)}
              >
                <Text style={styles.closeSheetBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}
      </Modal>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },

  // Header (Top Bar with Title and Mode Switcher)
  header: {
    height: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.outline,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
  },
  titleColumn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
  },

  // Segmented Mode Switcher (Class vs Teacher)
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 18,
    padding: 2,
    gap: 2,
  },
  segmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  segmentBtnActive: {
    backgroundColor: COLORS.primary,
  },
  segmentText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  segmentTextActive: {
    color: COLORS.onPrimary,
  },

  // Dropdown Selectors Bar
  dropdownBar: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 8,
    backgroundColor: COLORS.surface,
  },
  dropdownBtn: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1.2,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dropdownBtnHighlight: {
    backgroundColor: COLORS.surfaceLowest,
    borderColor: COLORS.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  dropdownBtnNormal: {
    backgroundColor: COLORS.surfaceLow,
    borderColor: COLORS.outline,
    opacity: 0.85,
  },
  dropdownBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dropdownBtnLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  dropdownBtnValue: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 1,
  },

  // Main Viewport (Divides height evenly into Part 1 and Part 2)
  mainContainer: {
    flex: 1,
    paddingHorizontal: 4,
    paddingBottom: 4,
    gap: 4,
  },

  // Section Container (Flex: 1 so each part gets 50% height)
  sectionContainer: {
    flex: 1,
    backgroundColor: COLORS.surfaceLowest,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.outline,
    overflow: 'hidden',
  },

  // Table Matrix
  tableMatrix: {
    flex: 1,
    flexDirection: 'column',
  },

  // Cell Baseline
  cell: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.outline,
    justifyContent: 'center',
  },

  // Header Row
  headerRow: {
    height: 32,
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceHigh,
  },
  cornerHeaderCell: {
    width: '12%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceContainer,
  },
  cornerHeaderLabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: COLORS.secondary,
  },
  periodHeaderCell: {
    width: '17.6%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 1,
  },
  periodNumeralBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 5,
    paddingVertical: 0.5,
    borderRadius: 3,
  },
  periodNumeralText: {
    color: COLORS.onPrimary,
    fontSize: 9,
    fontWeight: '900',
  },
  periodTimeText: {
    fontSize: 7.5,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 1,
  },

  // Data Rows
  dataRow: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: COLORS.surfaceLowest,
  },
  todayRow: {
    backgroundColor: '#F0F9FF',
  },
  dayHeaderCell: {
    width: '12%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceLow,
  },
  todayDayHeaderCell: {
    backgroundColor: COLORS.primary,
  },
  dayHeaderLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.text,
  },
  todayDayHeaderLabel: {
    color: COLORS.onPrimary,
  },

  // Data Cells
  dataCell: {
    width: '17.6%',
    paddingHorizontal: 2,
    paddingVertical: 1.5,
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceLowest,
  },
  emptyDataCell: {
    width: '17.6%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceLow,
  },
  emptyText: {
    color: COLORS.outline,
    fontSize: 11,
  },

  // Class Mode Cell Tags
  subjectTag: {
    paddingHorizontal: 3,
    paddingVertical: 1.5,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  subjectTagText: {
    fontSize: 8.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  teacherText: {
    fontSize: 8,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },

  // Teacher Mode Cell Tags
  classBadge: {
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },
  classBadgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  subjectText: {
    fontSize: 7.5,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
  },
  roomText: {
    fontSize: 7,
    fontWeight: '500',
    color: COLORS.textMuted,
    textAlign: 'center',
  },

  // Modal Overlay
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCard: {
    width: '90%',
    maxHeight: '80%',
    backgroundColor: COLORS.surfaceLowest,
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
  },
  modalSubtitle: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 4,
  },

  // Search Input Container
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceLow,
    borderWidth: 1,
    borderColor: COLORS.outline,
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 42,
    marginBottom: 10,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
    paddingVertical: 0,
  },
  resultCountRow: {
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  resultCountText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },

  // Options List
  optionsListScroll: {
    maxHeight: 340,
  },
  classList: {
    gap: 8,
  },

  // Class Option Card
  classOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.outline,
    backgroundColor: COLORS.surfaceLow,
  },
  classOptionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  classOptionIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceLowest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classOptionInfo: {
    flex: 1,
  },
  classOptionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.text,
  },
  classOptionTitleSelected: {
    color: COLORS.onPrimary,
  },
  classOptionSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  classOptionSubSelected: {
    color: 'rgba(255, 255, 255, 0.75)',
  },

  // Teacher Option Card
  teacherOptionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.outline,
    backgroundColor: COLORS.surfaceLow,
  },
  teacherOptionSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  teacherAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  teacherAvatarText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
  teacherCabinText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.secondary,
    marginTop: 2,
  },
  selectedCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySearchWrap: {
    paddingVertical: 24,
    alignItems: 'center',
  },
  emptySearchText: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
  },

  // Detail Sheet Modal
  detailSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.surfaceLowest,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
  },
  modalDragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.outline,
    alignSelf: 'center',
    marginBottom: 16,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailCategoryPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  detailCategoryText: {
    fontSize: 11,
    fontWeight: '900',
  },
  detailDayText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  detailSubjectTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 16,
  },
  detailMetaCard: {
    backgroundColor: COLORS.surfaceLow,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  detailMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  detailMetaLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    width: 80,
  },
  detailMetaValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
  },
  detailMetaDivider: {
    height: 1,
    backgroundColor: COLORS.outline,
    opacity: 0.5,
    marginVertical: 4,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDF2F8',
    borderColor: '#FBCFE8',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  noteText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.tertiary,
    flex: 1,
  },
  closeSheetBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  closeSheetBtnText: {
    color: COLORS.onPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
});
