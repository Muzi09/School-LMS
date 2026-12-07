import { PublishedSchedule } from '@/components/timetable/PublishedSchedule';
import React, { useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Text as RNText,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountModal } from '@/components/profile/AccountModal';
import { useSession } from '@/lib/session';
import {
  ChevronRight,
  CalendarDays,
  Radio,
  Users,
} from 'lucide-react-native';

// ─── Design Tokens ───────────────────────────────────────────────────
const C = {
  primary: '#000000',
  primaryDark: '#34AADC',
  primaryDeep: '#1B8CC4',
  primaryContainer: '#E3F5FD',
  onPrimary: '#ffffff',
  surface: '#ffffff',
  surfaceTinted: '#EEF8FE',
  surfaceGradientEnd: '#FAFEFF',
  onSurface: '#000000',
  onSurfaceSecondary: 'rgba(60,60,67,0.60)',
  onSurfaceTertiary: 'rgba(60,60,67,0.30)',
  cardBg: '#ffffff',
  cardBorder: '#F0F0F3',
  progressTrack: '#F0F0F3',
  pink: '#FF9EB0',
  pinkDeep: '#FF7C94',
  green: '#34C759',
  greenContainer: '#D1FAE5',
  greenBg: '#E8F9ED',
  orange: '#FF9500',
  orangeBg: '#FFF4E5',
  purple: '#5856D6',
  purpleBg: '#F0F0FC',
  blueBg: '#E3F5FD',
  // Quick Access tokens (identical to Student)
  examBg: '#E0E7FF',
  examFg: '#4F46E5',
  testBg: '#FCE7F3',
  testFg: '#DB2777',
  timetableBg: '#E3F5FD',
  timetableFg: '#000000',
  resultBg: '#FFF2D4',
  resultFg: '#FF9500',
  curriculumBg: '#F3E8FF',
  curriculumFg: '#7C3AED',
  materialBg: '#D1FAE5',
  materialFg: '#059669',
  liveBg: '#FEE2E2',
  liveFg: '#EF4444',
};

// ─── Quick Access Configuration (Same as Student) ────────────────────
const QUICK_ACCESS = [
  { key: 'timetable', label: 'Timetable', Icon: CalendarDays, bg: C.timetableBg, fg: C.timetableFg, route: '/teacher-timetable' },
  { key: 'live', label: 'Live', Icon: Radio, bg: C.liveBg, fg: C.liveFg, route: '/live-timetable' },
];

export default function TeacherHomeScreen() {
  const { user } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  return (
    <View style={[styles.flex1, { backgroundColor: C.surfaceTinted }]}>
      {/* ─── Top Header (Student Style UI & UX) ────────────────────────── */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Open account"
            onPress={() => setIsProfileOpen(true)}
          >
            <View style={[styles.avatar, { backgroundColor: C.primary }]}>
              <RNText style={styles.avatarInitials}>{user?.first_name[0]}{user?.last_name[0]}</RNText>
              <View style={styles.avatarOnlineBadge} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            style={styles.greetingWrap}
            onPress={() => setIsProfileOpen(true)}
          >
            <View style={styles.nameRow}>
              <RNText style={styles.greetingName}>Hello, {user?.first_name}</RNText>
              <ChevronRight size={14} color="#6B7280" strokeWidth={2.5} />
            </View>
            <RNText style={styles.greetingSub}>
              Teacher · {user?.school_name}
            </RNText>
          </TouchableOpacity>
        </View>
      </View>

      {/* ─── Scrollable Content ────────────────────────────────────────── */}
      <ScrollView
        style={styles.flex1}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Quick Access Grid */}
        <View style={styles.sectionHeader}>
          <RNText style={styles.sectionTitle}>Quick Access · Preview</RNText>
        </View>

        <View style={styles.quickGrid}>
          {[...QUICK_ACCESS, ...(user?.permissions?.includes('MANAGE_STAFF') ? [{ key: 'staff', label: 'Manage Staff', Icon: Users, bg: '#EDE9FE', fg: '#6D28D9', route: '/manage-staff' }] : [])].map((item) => (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.8}
              style={styles.quickItem}
              onPress={() => router.push(item.route as any)}
            >
              <View style={[styles.quickIcon, { backgroundColor: item.bg }]}>
                <item.Icon size={22} color={item.fg} strokeWidth={2.2} />
                {item.key === 'live' && (
                  <View style={styles.quickLiveBadge}>
                    <View style={styles.quickLiveDot} />
                  </View>
                )}
              </View>
              <RNText style={styles.quickLabel}>{item.label}</RNText>
            </TouchableOpacity>
          ))}
        </View>

        <PublishedSchedule initialMode="Today's Schedule" inline />

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ─── Teacher Profile Full-Screen Modal ─────────────────────── */}
      <AccountModal
        visible={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
      />
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  flex1: { flex: 1 },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: C.surfaceTinted,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  avatarInitials: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  avatarOnlineBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#34C759',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  greetingWrap: { flex: 1 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  greetingName: {
    fontSize: 20,
    fontWeight: '800',
    color: C.onSurface,
  },
  greetingSub: {
    fontSize: 12,
    fontWeight: '600',
    color: C.onSurfaceSecondary,
    marginTop: 1,
  },

  // Scroll Content
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },

  // Section Headers
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: C.onSurface,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: C.primary,
  },

  // Quick Access Grid
  quickGrid: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    flexWrap: 'wrap',
    gap: 16,
  },
  quickItem: {
    alignItems: 'center',
    width: 80,
  },
  quickIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  quickLiveBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 2,
    elevation: 2,
  },
  quickLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
  },
  quickLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: C.onSurface,
    textAlign: 'center',
  },

  // Card General
  card: {
    backgroundColor: C.cardBg,
    borderRadius: 20,
    padding: 18,
    marginTop: 14,
    borderWidth: 1,
    borderColor: C.cardBorder,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: C.onSurface,
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: C.onSurfaceSecondary,
    marginTop: 2,
  },
  periodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.progressTrack,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 2,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '600',
    color: C.onSurfaceSecondary,
  },

  // Progress Rows
  progressRow: {},
  progressLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: C.onSurface,
  },
  progressValue: {
    fontSize: 13,
    fontWeight: '700',
    color: C.onSurfaceSecondary,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: C.progressTrack,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },

  // Hero Card
  heroCard: {
    backgroundColor: '#000000',
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
  },
  heroTextCol: {
    gap: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#000000',
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 4,
  },
  heroSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
    lineHeight: 18,
  },

  // Stats Grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 8,
  },
  statCard: {
    width: '48%',
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  statIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#000000',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(60,60,67,0.60)',
  },

  // Action Grid
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
  },
  actionBtn: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  actionBtnTextDark: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  actionBtnTextLight: {
    color: '#000000',
    fontWeight: '700',
    fontSize: 13,
  },

  // Teacher's Portal
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    marginTop: 18,
  },
  dateSubtext: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1B8CC4',
  },
  portalList: {
    gap: 14,
    marginBottom: 24,
  },
  portalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  portalCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  portalHeaderLeftCol: {
    flex: 1,
    gap: 4,
  },
  portalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  portalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#000000',
  },
  todayDatePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  todayDatePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0369A1',
  },
  unifiedTimetableBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    flexShrink: 0,
  },
  unifiedTimetableBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0369A1',
  },

  // ── Collapsed Summary View Styles ──
  scheduleSummaryBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  summaryStatBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  summaryStatIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryStatTextCol: {
    flex: 1,
  },
  summaryStatNumber: {
    fontSize: 14,
    fontWeight: '800',
  },
  summaryStatLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  summarySubRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
    paddingTop: 8,
  },
  summarySubText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },

  // ── Expanded 10-Period List Styles ──
  todayScheduleBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  todayClassRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 10,
  },
  todayClassRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  todayPeriodCol: {
    width: 66,
  },
  todayPeriodNumeral: {
    fontSize: 11,
    fontWeight: '800',
    color: '#000000',
  },
  todayPeriodTime: {
    fontSize: 8.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  todayClassBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    minWidth: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayClassBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  todaySubjectCol: {
    flex: 1,
  },
  todaySubjectTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  todayRoomText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  expandDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  expandDropdownText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#000000',
  },

  scheduleCardLive: {
    borderColor: '#1B8CC4',
    borderWidth: 2,
    backgroundColor: '#FAFEFF',
  },
  scheduleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F4F4F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#444444',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  livePulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
  },
  scheduleSubject: {
    fontSize: 16,
    fontWeight: '700',
    color: '#000000',
  },
  scheduleDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scheduleClassText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1B8CC4',
  },
  bulletDot: {
    fontSize: 12,
    color: '#999999',
  },
  scheduleRoomText: {
    fontSize: 13,
    color: 'rgba(60,60,67,0.60)',
  },
  scheduleStudentCount: {
    fontSize: 13,
    color: 'rgba(60,60,67,0.60)',
  },
  liveActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000000',
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  liveActionText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  // Pending Items
  pendingCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F0F0F3',
  },
  pendingItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pendingIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingTextCol: {
    flex: 1,
    gap: 2,
  },
  pendingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000000',
  },
  pendingSubtitle: {
    fontSize: 12,
    color: 'rgba(60,60,67,0.60)',
  },
  pendingArrowBtn: {
    padding: 6,
  },
  pendingDivider: {
    height: 1,
    backgroundColor: '#F0F0F3',
    marginVertical: 12,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    gap: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#000000',
  },
  modalSub: {
    fontSize: 13,
    color: 'rgba(60,60,67,0.60)',
    marginBottom: 8,
  },
  inputTitle: {
    backgroundColor: '#F4F4F6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#000000',
  },
  modalActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F4F6',
    borderRadius: 12,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000000',
  },
  modalSubmitBtn: {
    flex: 2,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
    borderRadius: 12,
  },
  modalSubmitText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },

  // Curriculum Studio Card Styles
  curriculumStudioBody: {
    gap: 12,
    marginBottom: 12,
  },
  curriculumStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  curriculumSubjectPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  curriculumSubjTag: {
    backgroundColor: '#F5F3FF',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  curriculumSubjTagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6D28D9',
  },
  curriculumStudioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#000000',
    paddingVertical: 12,
    borderRadius: 12,
  },
  curriculumStudioBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
