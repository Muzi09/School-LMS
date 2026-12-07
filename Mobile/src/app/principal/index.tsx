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
  School,
} from 'lucide-react-native';

// ─── Design Tokens (Identical to Teacher) ─────────────────────────────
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
  timetableBg: '#E3F5FD',
  timetableFg: '#000000',
  liveBg: '#FEE2E2',
  liveFg: '#EF4444',
  staffBg: '#EDE9FE',
  staffFg: '#6D28D9',
};

// ─── Quick Access Configuration (Timetable, Live & My Staff) ───────────
const QUICK_ACCESS = [
  { key: 'timetable', label: 'Timetable', Icon: CalendarDays, bg: C.timetableBg, fg: C.timetableFg, route: '/timetable' },
  { key: 'live', label: 'Live', Icon: Radio, bg: C.liveBg, fg: C.liveFg, route: '/live-timetable' },
  { key: 'access', label: 'Staff access', Icon: Users, bg: C.staffBg, fg: C.staffFg, route: '/staff-access' },
  { key: 'school', label: 'Manage School', Icon: School, bg: '#DCFCE7', fg: '#15803D', route: '/manage-school' },
  { key: 'staff', label: 'Manage Staff', Icon: Users, bg: C.staffBg, fg: C.staffFg, route: '/manage-staff' },
];

export default function PrincipalHomeScreen() {
  const { user } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  return (
    <View style={[styles.flex1, { backgroundColor: C.surfaceTinted }]}>
      {/* ─── Top Header (Identical to Teacher) ─────────────────────────── */}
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
              Principal · {user?.school_name}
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
        {/* Quick Access Grid (Timetable, Live & My Staff) */}
        <View style={styles.sectionHeader}>
          <RNText style={styles.sectionTitle}>Quick Access · Preview</RNText>
        </View>

        <View style={styles.quickGrid}>
          {QUICK_ACCESS.map((item) => (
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

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* ─── Principal Profile Full-Screen Modal ─────────────────────── */}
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
});
