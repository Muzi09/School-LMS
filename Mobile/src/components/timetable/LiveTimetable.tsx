import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  X,
  MapPin,
  User,
  Coffee,
  AlertCircle,
  SlidersHorizontal,
  Check,
  Building2,
  BookOpen,
} from 'lucide-react-native';
import {
  TIMELINE_SETUPS,
  WING_OPTIONS,
  ALL_CLASSES_DATA,
  computeLivePeriodIndex,
  getPeriodDurationMins,
} from '@/data/liveTimetableData';

export function LiveTimetable() {
  const router = useRouter();

  // ─── Active Timeline Setup (Multiple Timelines Tabs) ────────────────
  const [activeTimelineId, setActiveTimelineId] = useState<string>('timeline-general');
  const activeTimeline = useMemo(() => {
    return TIMELINE_SETUPS.find((t) => t.id === activeTimelineId) || TIMELINE_SETUPS[0];
  }, [activeTimelineId]);

  // ─── Live Clock & Period Detection ──────────────────────────────────
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  const isRealSchoolHours = useMemo(() => {
    const mins = currentTime.getHours() * 60 + currentTime.getMinutes();
    return mins >= 480 && mins <= 900; // 8:00 AM to 3:00 PM
  }, [currentTime]);

  const simulatedMinutes = isRealSchoolHours
    ? currentTime.getHours() * 60 + currentTime.getMinutes()
    : 615; // 10:15 AM simulation

  // Live Period Index for the active timeline
  const livePeriodIndex = useMemo(() => {
    return computeLivePeriodIndex(activeTimeline.periods, simulatedMinutes);
  }, [activeTimeline, simulatedMinutes]);

  // Selected period index (can be forwarded/backwarded by user)
  const [selectedPeriodIndex, setSelectedPeriodIndex] = useState<number>(() => {
    return computeLivePeriodIndex(TIMELINE_SETUPS[0].periods, 615);
  });

  // Is viewing the live period?
  const isViewingLive = selectedPeriodIndex === livePeriodIndex;

  // Chips horizontal scroll ref to auto-scroll on change
  const chipsScrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  // Sync selected period when active timeline setup changes
  useEffect(() => {
    const newLiveIdx = computeLivePeriodIndex(activeTimeline.periods, simulatedMinutes);
    setSelectedPeriodIndex(newLiveIdx);
  }, [activeTimelineId]);

  // Auto-scroll micro-chips track to keep active period visible
  useEffect(() => {
    const approxChipWidth = 46;
    const targetX = Math.max(0, (selectedPeriodIndex - 2) * approxChipWidth);
    chipsScrollRef.current?.scrollTo({ x: targetX, animated: true });
  }, [selectedPeriodIndex]);

  // Pulse animation for live beacon
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.35,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  // Clock ticker every 30s
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // ─── Period Navigation Chevrons ─────────────────────────────────────
  const handlePrevPeriod = () => {
    if (selectedPeriodIndex > 0) {
      setSelectedPeriodIndex(selectedPeriodIndex - 1);
    }
  };

  const handleNextPeriod = () => {
    if (selectedPeriodIndex < activeTimeline.periods.length - 1) {
      setSelectedPeriodIndex(selectedPeriodIndex + 1);
    }
  };

  const handleSelectPeriod = (index: number) => {
    setSelectedPeriodIndex(index);
  };

  // Snap back to Live Period
  const handleSnapToLive = () => {
    setSelectedPeriodIndex(livePeriodIndex);
  };

  // ─── Wing Filter & Search State ─────────────────────────────────────
  const [selectedWing, setSelectedWing] = useState<string>('all');
  const [isWingModalOpen, setIsWingModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterMode, setFilterMode] = useState<'all' | 'timelineOnly'>('all');

  const selectedPeriod = activeTimeline.periods[selectedPeriodIndex] || activeTimeline.periods[0];
  const selectedPeriodDuration = getPeriodDurationMins(selectedPeriod.startTime, selectedPeriod.endTime);

  // Formatted clock string e.g. "10:15 AM"
  const timeDisplayStr = useMemo(() => {
    const h = Math.floor(simulatedMinutes / 60);
    const m = simulatedMinutes % 60;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h;
    return `${h12.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')} ${ampm}`;
  }, [simulatedMinutes]);

  // ─── Filtered Classes List (Always sorted alphabetically in natural order) ──
  const filteredClasses = useMemo(() => {
    const list = ALL_CLASSES_DATA.filter((cls) => {
      // 1. Wing Filter
      if (selectedWing !== 'all' && cls.wing !== selectedWing) {
        return false;
      }

      // 2. Timeline only filter (if user enabled "Only this Timeline")
      if (filterMode === 'timelineOnly' && cls.timelineId !== activeTimeline.id) {
        return false;
      }

      // 3. Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const currentAssignment = cls.schedule[selectedPeriodIndex];
        const matchClass = cls.fullName.toLowerCase().includes(q) || cls.shortCode.toLowerCase().includes(q);
        const matchTeacher = (currentAssignment?.teacher || '').toLowerCase().includes(q);
        const matchSubject = (currentAssignment?.subject || '').toLowerCase().includes(q);
        const matchRoom = cls.room.toLowerCase().includes(q);
        return matchClass || matchTeacher || matchSubject || matchRoom;
      }

      return true;
    });

    // Always sort alphabetically in natural alphanumeric order (e.g. 1-A, 1-B, 2-A... 10-A, 11-A, 12-A, LKG-A, NUR-A, UKG-A)
    return list.sort((a, b) =>
      a.shortCode.localeCompare(b.shortCode, undefined, { numeric: true, sensitivity: 'base' })
    );
  }, [selectedWing, filterMode, activeTimeline.id, searchQuery, selectedPeriodIndex]);

  return (
    <View style={styles.container}>
      {/* ─── Top Header Navigation Bar (Dense Scale) ─────────────────── */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          activeOpacity={0.7}
          accessibilityLabel="Go back"
        >
          <ChevronLeft size={18} color="#0F172A" />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Live Time Table</Text>
        </View>

        {/* Embedded LIVE Button + Time on Top Right */}
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleSnapToLive}
          style={[
            styles.topLiveTimeButton,
            isViewingLive ? styles.topLiveTimeButtonActive : styles.topLiveTimeButtonDim,
          ]}
          accessibilityLabel={isViewingLive ? "Live Period active" : "Tap to snap to Live Period"}
        >
          {isViewingLive ? (
            <Animated.View
              style={[
                styles.topLiveBeaconDot,
                { transform: [{ scale: pulseAnim }] },
              ]}
            />
          ) : (
            <View style={styles.topLiveDimDot} />
          )}
          <Text
            style={[
              styles.topLiveText,
              isViewingLive ? styles.topLiveTextActive : styles.topLiveTextDim,
            ]}
          >
            LIVE
          </Text>
          <Text
            style={[
              styles.topLiveDivider,
              isViewingLive ? styles.topLiveDividerActive : styles.topLiveDividerDim,
            ]}
          >
            ·
          </Text>
          <Text
            style={[
              styles.topTimeText,
              isViewingLive ? styles.topTimeTextActive : styles.topTimeTextDim,
            ]}
          >
            {timeDisplayStr}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.mainScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ─── 1. Multiple Timelines Setup Switcher Tabs (Dense Scale) ── */}
        <View style={styles.timelineTabsSection}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.timelineTabsContainer}
          >
            {TIMELINE_SETUPS.map((setup) => {
              const isSelected = setup.id === activeTimelineId;
              return (
                <TouchableOpacity
                  key={setup.id}
                  activeOpacity={0.8}
                  onPress={() => setActiveTimelineId(setup.id)}
                  style={[
                    styles.timelineTab,
                    isSelected ? styles.timelineTabActive : styles.timelineTabInactive,
                  ]}
                  accessibilityLabel={`Timeline ${setup.shortName}`}
                >
                  <Text
                    style={[
                      styles.tabBadge,
                      isSelected ? styles.tabBadgeActive : styles.tabBadgeInactive,
                    ]}
                  >
                    {setup.badge}
                  </Text>
                  <Text
                    style={[
                      styles.tabTitle,
                      isSelected ? styles.tabTitleActive : styles.tabTitleInactive,
                    ]}
                    numberOfLines={1}
                  >
                    {setup.shortName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* ─── 2. Active Period Schedule (Split HUD - Dense Scale) ────── */}
        <View style={styles.timelineCard}>
          <View style={styles.timelineHeaderRow}>
            <Text style={styles.timelineCardTitle}>{activeTimeline.name}</Text>
          </View>

          <View style={styles.splitHudContainer}>
            {/* Row 1: High Clarity HUD Readout with Previous/Next controls */}
            <View style={styles.hudTopRow}>
              <TouchableOpacity
                onPress={handlePrevPeriod}
                disabled={selectedPeriodIndex === 0}
                activeOpacity={0.7}
                style={[
                  styles.hudChevron,
                  selectedPeriodIndex === 0 && styles.hudChevronDisabled,
                ]}
                accessibilityLabel="Previous period"
              >
                <ChevronLeft
                  size={16}
                  color={selectedPeriodIndex === 0 ? '#CBD5E1' : '#0F172A'}
                  strokeWidth={2.4}
                />
              </TouchableOpacity>

              <View style={styles.hudCenterBadge}>
                {isViewingLive && <View style={styles.slotLiveDot} />}
                <Text style={styles.hudPeriodTitle}>{selectedPeriod.label}</Text>
                <Text style={styles.hudDivider}>·</Text>
                <Text style={styles.hudTimeText}>
                  {selectedPeriod.startTime} - {selectedPeriod.endTime}
                </Text>
                <View style={styles.hudDurPill}>
                  <Text style={styles.hudDurText}>{selectedPeriodDuration}m</Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleNextPeriod}
                disabled={selectedPeriodIndex === activeTimeline.periods.length - 1}
                activeOpacity={0.7}
                style={[
                  styles.hudChevron,
                  selectedPeriodIndex === activeTimeline.periods.length - 1 && styles.hudChevronDisabled,
                ]}
                accessibilityLabel="Next period"
              >
                <ChevronRight
                  size={16}
                  color={
                    selectedPeriodIndex === activeTimeline.periods.length - 1
                      ? '#CBD5E1'
                      : '#0F172A'
                  }
                  strokeWidth={2.4}
                />
              </TouchableOpacity>
            </View>

            {/* Row 2: Micro Chips Scrubber Track */}
            <ScrollView
              ref={chipsScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.hudChipsTrack}
            >
              {activeTimeline.periods.map((p, idx) => {
                const isSelected = selectedPeriodIndex === idx;
                const isLiveSlot = livePeriodIndex === idx;
                return (
                  <TouchableOpacity
                    key={p.id}
                    activeOpacity={0.8}
                    onPress={() => handleSelectPeriod(idx)}
                    style={[
                      styles.hudChip,
                      isSelected ? styles.hudChipSelected : styles.hudChipNormal,
                      p.type === 'break' && !isSelected && styles.hudChipBreak,
                    ]}
                    accessibilityLabel={`Period ${p.label}`}
                  >
                    {isLiveSlot && <View style={styles.hudChipLiveDot} />}
                    <Text
                      style={[
                        styles.hudChipText,
                        isSelected ? styles.hudChipTextSelected : styles.hudChipTextNormal,
                        p.type === 'break' && !isSelected && styles.hudChipTextBreak,
                      ]}
                    >
                      {p.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>

        {/* ─── 3. Wings Dropdown & Search Bar (Dense Scale) ───────────── */}
        <View style={styles.filterSection}>
          <View style={styles.filterBarRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setIsWingModalOpen(true)}
              style={styles.wingDropdownBtn}
              accessibilityLabel="Select school wing"
            >
              <Building2 size={14} color="#0F172A" />
              <View style={styles.wingBtnTextWrap}>
                <Text style={styles.wingBtnLabel}>
                  {selectedWing === 'all' ? 'All Classes' : selectedWing}
                </Text>
                <Text style={styles.wingBtnCount}>
                  {selectedWing === 'all'
                    ? '36 Classes'
                    : `${filteredClasses.length} Classes`}
                </Text>
              </View>
              <ChevronDown size={13} color="#64748B" />
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                setFilterMode((prev) => (prev === 'all' ? 'timelineOnly' : 'all'))
              }
              style={[
                styles.modeToggleBtn,
                filterMode === 'timelineOnly' && styles.modeToggleBtnActive,
              ]}
              accessibilityLabel="Toggle timeline filter"
            >
              <SlidersHorizontal
                size={12}
                color={filterMode === 'timelineOnly' ? '#FFFFFF' : '#475569'}
              />
              <Text
                style={[
                  styles.modeToggleText,
                  filterMode === 'timelineOnly' && styles.modeToggleTextActive,
                ]}
              >
                {filterMode === 'timelineOnly' ? 'Timeline Only' : 'All Wings'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.searchBox}>
            <Search size={13} color="#94A3B8" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search class, teacher or subject..."
              placeholderTextColor="#94A3B8"
              style={styles.searchInput}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <X size={13} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>

          {/* Stats Bar (Dense Scale) */}
          <View style={styles.listStatsBar}>
            <Text style={styles.listStatsText}>
              Showing <Text style={{ fontWeight: '700', color: '#0F172A' }}>{filteredClasses.length}</Text> classes (A–Z) · Period{' '}
              <Text style={{ fontWeight: '700', color: '#0F172A' }}>{selectedPeriod.label}</Text>
            </Text>
            {filterMode === 'all' && (
              <Text style={styles.listDimHint}>
                Dimmed cards follow other bell setups
              </Text>
            )}
          </View>
        </View>

        {/* ─── 4. Compact Class Cards (NORMAL / BALANCED SCALE) ───────── */}
        <View style={styles.classesListContainer}>
          {filteredClasses.length === 0 ? (
            <View style={styles.emptyState}>
              <Search size={32} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>No Classes Found</Text>
              <Text style={styles.emptySubtitle}>
                No classes match "{searchQuery}" in {selectedWing === 'all' ? 'any wing' : selectedWing}.
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setSearchQuery('');
                  setSelectedWing('all');
                  setFilterMode('all');
                }}
                style={styles.clearFiltersBtn}
              >
                <Text style={styles.clearFiltersText}>Reset Filters</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredClasses.map((cls) => {
              const belongsToTimeline = cls.timelineId === activeTimeline.id;
              const assignment = cls.schedule[selectedPeriodIndex] || {
                subject: 'Self Study / Prep',
                teacher: cls.classTeacher,
              };

              const isPriyaTeaching =
                assignment.teacher.toLowerCase().includes('priya') ||
                assignment.teacher.toLowerCase().includes('sharma');

              const isBreakPeriod =
                selectedPeriod.type === 'break' || assignment.isBreak;

              return (
                <View
                  key={cls.id}
                  style={[
                    styles.compactCard,
                    belongsToTimeline ? styles.compactCardActive : styles.compactCardDim,
                    isPriyaTeaching && belongsToTimeline && styles.compactCardPriyaHighlight,
                  ]}
                >
                  {/* Top Row: Class & Section shown ONCE only + Wing + Room no. */}
                  <View style={styles.compactCardHeader}>
                    <View style={styles.classIdentifierWrap}>
                      <View
                        style={[
                          styles.compactClassBadge,
                          belongsToTimeline
                            ? styles.compactClassBadgeActive
                            : styles.compactClassBadgeDim,
                        ]}
                      >
                        <Text
                          style={[
                            styles.compactClassBadgeText,
                            belongsToTimeline
                              ? styles.compactClassBadgeTextActive
                              : styles.compactClassBadgeTextDim,
                          ]}
                        >
                          Class {cls.shortCode}
                        </Text>
                      </View>
                      <Text style={styles.compactWingText}>
                        {cls.wing}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.compactRoomBadge,
                        belongsToTimeline
                          ? styles.compactRoomBadgeActive
                          : styles.compactRoomBadgeDim,
                      ]}
                    >
                      <MapPin
                        size={11.5}
                        color={belongsToTimeline ? '#0369A1' : '#94A3B8'}
                      />
                      <Text
                        style={[
                          styles.compactRoomText,
                          belongsToTimeline
                            ? styles.compactRoomTextActive
                            : styles.compactRoomTextDim,
                        ]}
                      >
                        {cls.room}
                      </Text>
                    </View>
                  </View>

                  {/* Bottom Row: Direct Subject & Teacher (Normal Scale, Direct Labels) */}
                  <View style={styles.compactCardBody}>
                    <View style={styles.compactSubjectVal}>
                      {isBreakPeriod ? (
                        <Coffee
                          size={13}
                          color={belongsToTimeline ? '#B45309' : '#94A3B8'}
                        />
                      ) : (
                        <BookOpen
                          size={13}
                          color={belongsToTimeline ? '#4338CA' : '#94A3B8'}
                        />
                      )}
                      <Text
                        style={[
                          styles.compactSubjectText,
                          !belongsToTimeline && styles.dimText,
                          isBreakPeriod && styles.compactBreakSubjectText,
                        ]}
                        numberOfLines={1}
                      >
                        {assignment.subject}
                      </Text>
                    </View>

                    <View style={styles.compactTeacherVal}>
                      <User
                        size={13}
                        color={
                          isPriyaTeaching && belongsToTimeline
                            ? '#E11D48'
                            : belongsToTimeline
                            ? '#047857'
                            : '#94A3B8'
                        }
                      />
                      <Text
                        style={[
                          styles.compactTeacherText,
                          !belongsToTimeline && styles.dimText,
                          isPriyaTeaching &&
                            belongsToTimeline &&
                            styles.compactPriyaTeacherText,
                        ]}
                        numberOfLines={1}
                      >
                        {assignment.teacher}
                      </Text>
                      {isPriyaTeaching && belongsToTimeline && (
                        <View style={styles.priyaInlineTag}>
                          <Text style={styles.priyaInlineTagText}>
                            My Class
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {!belongsToTimeline && (
                    <View style={styles.compactDifferentTimelineNote}>
                      <AlertCircle size={11} color="#D97706" />
                      <Text style={styles.compactDifferentTimelineText}>
                        Bell timings are different for this Class
                      </Text>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>

      {/* ─── Wings Selector Modal ────────────────────────────────────── */}
      <Modal
        visible={isWingModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsWingModalOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalBackdrop}
          onPress={() => setIsWingModalOpen(false)}
        >
          <View style={styles.modalCard} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Select School Wing</Text>
                <Text style={styles.modalSubtitle}>Filter classes by academic section</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsWingModalOpen(false)}
                style={styles.modalCloseBtn}
              >
                <X size={16} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.wingOptionsList}>
              {WING_OPTIONS.map((w) => {
                const isSelected = selectedWing === w.id;
                return (
                  <TouchableOpacity
                    key={w.id}
                    activeOpacity={0.7}
                    onPress={() => {
                      setSelectedWing(w.id);
                      setIsWingModalOpen(false);
                    }}
                    style={[
                      styles.wingOptionRow,
                      isSelected && styles.wingOptionRowSelected,
                    ]}
                  >
                    <View style={styles.wingOptionLeft}>
                      <Building2 size={16} color={isSelected ? '#0F172A' : '#64748B'} />
                      <Text
                        style={[
                          styles.wingOptionLabel,
                          isSelected && styles.wingOptionLabelSelected,
                        ]}
                      >
                        {w.label}
                      </Text>
                    </View>
                    <View style={styles.wingOptionRight}>
                      <View style={[styles.countPill, isSelected && styles.countPillSelected]}>
                        <Text style={[styles.countPillText, isSelected && styles.countPillTextSelected]}>
                          {w.count}
                        </Text>
                      </View>
                      {isSelected && <Check size={15} color="#0F172A" strokeWidth={2.6} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  // ─── 1. TOP HEADER (Dense Scale) ────────────────────────────────────
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
    marginLeft: 10,
  },
  headerTitle: {
    fontSize: 15, // Dense
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },

  // Embedded LIVE Button with Time (Dense Scale)
  topLiveTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 8,
    borderWidth: 1,
  },
  topLiveTimeButtonActive: {
    backgroundColor: '#DC2626',
    borderColor: '#B91C1C',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
    opacity: 1,
  },
  topLiveTimeButtonDim: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
    opacity: 0.5,
  },
  topLiveBeaconDot: {
    width: 5.5,
    height: 5.5,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
  },
  topLiveDimDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#94A3B8',
  },
  topLiveText: {
    fontSize: 9.5, // Dense
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  topLiveTextActive: {
    color: '#FFFFFF',
  },
  topLiveTextDim: {
    color: '#64748B',
  },
  topLiveDivider: {
    fontSize: 10,
    fontWeight: '700',
  },
  topLiveDividerActive: {
    color: 'rgba(255,255,255,0.7)',
  },
  topLiveDividerDim: {
    color: '#94A3B8',
  },
  topTimeText: {
    fontSize: 9.5, // Dense
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  topTimeTextActive: {
    color: '#FFFFFF',
  },
  topTimeTextDim: {
    color: '#64748B',
  },

  mainScroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },

  // ─── 2. TIMELINE SETUP TABS (Dense Scale) ───────────────────────────
  timelineTabsSection: {
    paddingTop: 7,
    paddingBottom: 3,
  },
  timelineTabsContainer: {
    paddingHorizontal: 16,
    gap: 7,
  },
  timelineTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
  },
  timelineTabActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  timelineTabInactive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  tabBadge: {
    fontSize: 8.5, // Dense
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  tabBadgeActive: {
    color: '#38BDF8',
  },
  tabBadgeInactive: {
    color: '#64748B',
  },
  tabTitle: {
    fontSize: 10.5, // Dense
    fontWeight: '700',
  },
  tabTitleActive: {
    color: '#FFFFFF',
  },
  tabTitleInactive: {
    color: '#334155',
  },

  // ─── 3. SPLIT HUD PERIOD CARD (Dense Scale) ─────────────────────────
  timelineCard: {
    marginHorizontal: 16,
    marginTop: 5,
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 7,
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  timelineHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 5,
    marginBottom: 5,
  },
  timelineCardTitle: {
    fontSize: 11, // Dense
    fontWeight: '800',
    color: '#0F172A',
  },

  // Split HUD Styles (Dense Scale)
  splitHudContainer: {
    gap: 5,
  },
  hudTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 3,
  },
  hudChevron: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudChevronDisabled: {
    opacity: 0.25,
  },
  hudCenterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
  },
  slotLiveDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    backgroundColor: '#22C55E',
  },
  hudPeriodTitle: {
    fontSize: 11.5, // Dense
    fontWeight: '900',
    color: '#0F172A',
  },
  hudDivider: {
    fontSize: 10,
    color: '#94A3B8',
  },
  hudTimeText: {
    fontSize: 10.5, // Dense
    fontWeight: '700',
    color: '#334155',
    fontVariant: ['tabular-nums'],
  },
  hudDurPill: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 4.5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  hudDurText: {
    fontSize: 8.5, // Dense
    fontWeight: '800',
    color: '#0369A1',
  },
  hudChipsTrack: {
    paddingHorizontal: 3,
    gap: 4.5,
  },
  hudChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7.5,
    paddingVertical: 3.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  hudChipNormal: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  hudChipSelected: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  hudChipBreak: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  hudChipLiveDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#22C55E',
  },
  hudChipText: {
    fontSize: 9.5, // Dense
    fontWeight: '800',
  },
  hudChipTextNormal: {
    color: '#475569',
  },
  hudChipTextSelected: {
    color: '#FFFFFF',
  },
  hudChipTextBreak: {
    color: '#B45309',
  },

  // ─── 4. FILTER & SEARCH SECTION (Dense Scale) ───────────────────────
  filterSection: {
    paddingHorizontal: 16,
    marginTop: 7,
  },
  filterBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  wingDropdownBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  wingBtnTextWrap: {
    flex: 1,
    marginHorizontal: 5,
  },
  wingBtnLabel: {
    fontSize: 10.5, // Dense
    fontWeight: '700',
    color: '#0F172A',
  },
  wingBtnCount: {
    fontSize: 9, // Dense
    color: '#64748B',
  },
  modeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modeToggleBtnActive: {
    backgroundColor: '#0F172A',
    borderColor: '#0F172A',
  },
  modeToggleText: {
    fontSize: 10, // Dense
    fontWeight: '700',
    color: '#475569',
  },
  modeToggleTextActive: {
    color: '#FFFFFF',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    marginTop: 5,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 11, // Dense
    color: '#0F172A',
    paddingVertical: 1,
  },
  listStatsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 2,
  },
  listStatsText: {
    fontSize: 9.5, // Dense
    color: '#64748B',
    fontWeight: '500',
  },
  listDimHint: {
    fontSize: 8.5, // Dense
    color: '#D97706',
    fontWeight: '600',
  },

  // ─── 5. COMPACT CLASS CARDS (NORMAL / BALANCED SCALE) ───────────────
  classesListContainer: {
    paddingHorizontal: 16,
    marginTop: 6,
    gap: 6,
  },
  compactCard: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
  },
  compactCardActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  compactCardDim: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    opacity: 0.55,
    borderStyle: 'dashed',
  },
  compactCardPriyaHighlight: {
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
  },
  compactCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  classIdentifierWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  compactClassBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  compactClassBadgeActive: {
    backgroundColor: '#0F172A',
  },
  compactClassBadgeDim: {
    backgroundColor: '#E2E8F0',
  },
  compactClassBadgeText: {
    fontSize: 11.5, // Normal / Balanced
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  compactClassBadgeTextActive: {
    color: '#FFFFFF',
  },
  compactClassBadgeTextDim: {
    color: '#64748B',
  },
  compactWingText: {
    fontSize: 10, // Normal / Balanced
    color: '#64748B',
    fontWeight: '500',
  },
  compactRoomBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  compactRoomBadgeActive: {
    backgroundColor: '#E0F2FE',
  },
  compactRoomBadgeDim: {
    backgroundColor: '#F1F5F9',
  },
  compactRoomText: {
    fontSize: 10.5, // Normal / Balanced
    fontWeight: '700',
  },
  compactRoomTextActive: {
    color: '#0369A1',
  },
  compactRoomTextDim: {
    color: '#94A3B8',
  },
  compactCardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 5,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  compactSubjectVal: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
  },
  compactTeacherVal: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4.5,
  },
  compactSubjectText: {
    fontSize: 11.5, // Normal / Balanced
    fontWeight: '700',
    color: '#1E293B',
    flex: 1,
  },
  compactBreakSubjectText: {
    color: '#B45309',
    fontWeight: '800',
  },
  compactTeacherText: {
    fontSize: 11, // Normal / Balanced
    fontWeight: '600',
    color: '#0F172A',
    flex: 1,
  },
  compactPriyaTeacherText: {
    color: '#BE123C',
    fontWeight: '800',
  },
  priyaInlineTag: {
    backgroundColor: '#FFE4E6',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  priyaInlineTagText: {
    fontSize: 8.5, // Normal / Balanced
    fontWeight: '800',
    color: '#BE123C',
  },
  dimText: {
    color: '#64748B',
  },
  compactDifferentTimelineNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
    marginTop: 5,
  },
  compactDifferentTimelineText: {
    fontSize: 8.5, // Normal / Balanced
    fontWeight: '700',
    color: '#B45309',
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 10.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 3,
  },
  clearFiltersBtn: {
    marginTop: 10,
    backgroundColor: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 6,
  },
  clearFiltersText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // Wings Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wingOptionsList: {
    gap: 5,
  },
  wingOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  wingOptionRowSelected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#0F172A',
  },
  wingOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  wingOptionLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#334155',
  },
  wingOptionLabelSelected: {
    fontWeight: '800',
    color: '#0F172A',
  },
  wingOptionRight: {
    flexDirection: 'row',
  },
  countPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 5,
  },
  countPillSelected: {
    backgroundColor: '#E2E8F0',
  },
  countPillText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#64748B',
  },
  countPillTextSelected: {
    color: '#0F172A',
  },
});
