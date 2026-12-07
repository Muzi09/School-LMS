import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Palette,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
  X,
} from 'lucide-react-native';
import { useSession, type MyProfileData } from '@/lib/session';
import { useColorScheme } from '@/hooks/use-color-scheme';

const FALLBACK_LOGO = require('@/assets/images/ideal-logo.jpg');

function formatDateDisplay(isoDate: string | null | undefined): string {
  if (!isoDate) return 'N/A';
  const parsed = new Date(isoDate + (isoDate.length === 10 ? 'T00:00:00' : ''));
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatTime12h(hhmm: string): string {
  const parts = hhmm.split(':');
  if (parts.length < 2) return hhmm;
  const hour24 = Number(parts[0]);
  const minute = Number(parts[1]);
  if (Number.isNaN(hour24) || Number.isNaN(minute)) return hhmm;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${suffix}`;
}

function formatShiftDuration(start: string, end: string): string | null {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return null;
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff <= 0) return null;
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

export function ProfileScreenContent({
  onBack,
  mode = 'modal',
}: {
  onBack: () => void;
  mode?: 'modal' | 'screen';
}) {
  const { user, getProfile, changePassword, signOut, resolveAssetUrl } = useSession();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [profile, setProfile] = useState<MyProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Change password state
  const [showPasswordCard, setShowPasswordCard] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const theme = isDark
    ? {
        bg: '#090D16',
        headerBg: '#0F172A',
        heroBg: '#141B2D',
        heroBorder: '#24304A',
        cardBg: '#111827',
        cardBorder: '#1F2937',
        nestedBg: '#0B1220',
        nestedBorder: '#253147',
        text: '#F8FAFC',
        subtext: '#94A3B8',
        muted: '#64748B',
        accent: '#38BDF8',
        accentBg: 'rgba(56, 189, 248, 0.14)',
        chipBg: '#1E293B',
        chipText: '#E2E8F0',
        inputBg: '#0B1220',
        inputBorder: '#334155',
        successBg: 'rgba(16, 185, 129, 0.14)',
        successBorder: 'rgba(52, 211, 153, 0.35)',
        successText: '#6EE7B7',
        errorBg: 'rgba(239, 68, 68, 0.14)',
        errorBorder: 'rgba(248, 113, 113, 0.35)',
        errorText: '#FCA5A5',
        primaryBtn: '#FFFFFF',
        primaryBtnText: '#090D16',
        divider: '#1F2937',
      }
    : {
        bg: '#EEF8FE',
        headerBg: '#FFFFFF',
        heroBg: '#1D1A4B',
        heroBorder: '#312E73',
        cardBg: '#FFFFFF',
        cardBorder: '#E2E8F0',
        nestedBg: '#F8FAFC',
        nestedBorder: '#E2E8F0',
        text: '#0F172A',
        subtext: '#64748B',
        muted: '#94A3B8',
        accent: '#1B8CC4',
        accentBg: '#E3F5FD',
        chipBg: '#F1F5F9',
        chipText: '#1E293B',
        inputBg: '#F8FAFC',
        inputBorder: '#CBD5E1',
        successBg: '#ECFDF5',
        successBorder: '#A7F3D0',
        successText: '#047857',
        errorBg: '#FEF2F2',
        errorBorder: '#FECACA',
        errorText: '#B91C1C',
        primaryBtn: '#000000',
        primaryBtnText: '#FFFFFF',
        divider: '#F1F5F9',
      };

  const fetchProfileData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const data = await getProfile();
        setProfile(data);
      } catch (e) {
        setLoadError(e instanceof Error ? e.message : 'Unable to load your profile.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getProfile],
  );

  useEffect(() => {
    void fetchProfileData(false);
  }, [fetchProfileData]);

  async function handleUpdatePassword() {
    setPwError('');
    setPwSuccess('');
    if (!currentPassword) {
      setPwError('Enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPwError('New password must be different from your current password.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await changePassword(currentPassword, newPassword, confirmPassword);
      setPwSuccess(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e) {
      setPwError(e instanceof Error ? e.message : 'Could not update password.');
    } finally {
      setPwBusy(false);
    }
  }

  function confirmSignOut() {
    if (Platform.OS === 'web') {
      onBack();
      void signOut();
      return;
    }
    Alert.alert('Sign Out', 'Are you sure you want to sign out of your school account?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          onBack();
          void signOut();
        },
      },
    ]);
  }

  if (!user) return null;

  const fullName =
    profile?.full_name || `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'User';
  const designation =
    profile?.designation || (user.role === 1 ? 'Principal' : 'Teacher');
  const initials = `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase() || 'U';
  const staff = profile?.staff_details ?? null;
  const principal = profile?.principal_details ?? null;
  const emblemUri = resolveAssetUrl(profile?.school_emblem_url ?? user.school_emblem_url);

  const roleBadgeStyle = staff
    ? staff.is_academic && staff.is_non_academic
      ? { bg: '#EDE9FE', fg: '#6D28D9' }
      : staff.is_non_academic
        ? { bg: '#FEF3C7', fg: '#B45309' }
        : { bg: '#DCFCE7', fg: '#15803D' }
    : { bg: '#E0F2FE', fg: '#0369A1' };

  return (
    <View style={[styles.flex1, { backgroundColor: theme.bg }]}>
      {/* ─── Top Bar ─────────────────────────────────────────────────────── */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top + 8,
            backgroundColor: theme.headerBg,
            borderBottomColor: theme.cardBorder,
          },
        ]}
      >
        <TouchableOpacity
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={mode === 'modal' ? 'Close profile' : 'Go back'}
          style={[styles.iconBtn, { backgroundColor: theme.nestedBg, borderColor: theme.cardBorder }]}
          activeOpacity={0.75}
        >
          {mode === 'modal' ? (
            <X size={20} color={theme.text} />
          ) : (
            <ChevronLeft size={22} color={theme.text} />
          )}
        </TouchableOpacity>

        <Text accessibilityRole="header" style={[styles.topBarTitle, { color: theme.text }]}>
          My Profile
        </Text>

        <TouchableOpacity
          onPress={() => void fetchProfileData(true)}
          accessibilityRole="button"
          accessibilityLabel="Refresh profile"
          style={[styles.iconBtn, { backgroundColor: theme.nestedBg, borderColor: theme.cardBorder }]}
          activeOpacity={0.75}
        >
          <RefreshCw size={18} color={theme.subtext} />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void fetchProfileData(true)}
              tintColor={theme.accent}
            />
          }
        >
          {/* ─── Header: Full Name + Designation ──────────────────────────── */}
          <View
            style={[
              styles.heroCard,
              { backgroundColor: theme.heroBg, borderColor: theme.heroBorder },
            ]}
          >
            <View style={styles.heroTopRow}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials}</Text>
                <View style={styles.onlineDot} />
              </View>

              <View style={styles.heroIdentity}>
                <Text style={styles.heroFullName} numberOfLines={2}>
                  {fullName}
                </Text>
                <View style={styles.designationRow}>
                  <Briefcase size={13} color="#BAE6FD" />
                  <Text style={styles.heroDesignation}>{designation}</Text>
                </View>
                {(profile?.school_name || user.school_name) && (
                  <Text style={styles.heroSchoolName} numberOfLines={1}>
                    {profile?.school_name || user.school_name}
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.heroMetaPills}>
              <View style={styles.heroPill}>
                <View style={styles.activePulseDot} />
                <Text style={styles.heroPillText}>
                  {profile?.is_active !== false ? 'Active Account' : 'Inactive'}
                </Text>
              </View>

              {staff?.staff_id ? (
                <View style={styles.heroPill}>
                  <Hash size={12} color="#E0F2FE" />
                  <Text style={[styles.heroPillText, styles.mono]}>
                    {staff.staff_id}
                  </Text>
                </View>
              ) : principal?.school_code ? (
                <View style={styles.heroPill}>
                  <Hash size={12} color="#E0F2FE" />
                  <Text style={[styles.heroPillText, styles.mono]}>
                    Code: {principal.school_code}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {loading && !profile ? (
            <View style={[styles.loadingCard, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}>
              <ActivityIndicator size="small" color={theme.accent} />
              <Text style={[styles.loadingText, { color: theme.subtext }]}>
                Loading profile details…
              </Text>
            </View>
          ) : null}

          {!!loadError && (
            <View
              accessibilityRole="alert"
              style={[
                styles.alertBox,
                { backgroundColor: theme.errorBg, borderColor: theme.errorBorder },
              ]}
            >
              <AlertCircle size={18} color={theme.errorText} />
              <View style={styles.flex1}>
                <Text style={[styles.alertText, { color: theme.errorText }]}>{loadError}</Text>
              </View>
              <Pressable onPress={() => void fetchProfileData(false)}>
                <Text style={[styles.retryLink, { color: theme.errorText }]}>Retry</Text>
              </Pressable>
            </View>
          )}

          {/* ─── Contact Information (Both Staff & Principal) ──────────────── */}
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}>
            <SectionHeader icon={<Phone size={16} color={theme.accent} />} title="Contact Information" textColor={theme.text} />

            <View style={styles.infoList}>
              <InfoRow
                icon={<Mail size={16} color={theme.subtext} />}
                label="Email Address"
                value={profile?.email || user.email || 'Not provided'}
                theme={theme}
              />
              <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />
              <InfoRow
                icon={<Phone size={16} color={theme.subtext} />}
                label="Mobile Number"
                value={profile?.login_mobile || user.login_mobile || 'Not provided'}
                mono
                theme={theme}
              />
            </View>
          </View>

          {/* ─── Staff-Specific Sections ───────────────────────────────────── */}
          {user.role === 2 && staff && (
            <>
              {/* Staff Identity & Personal Details */}
              <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}>
                <SectionHeader
                  icon={<BadgeCheck size={16} color={theme.accent} />}
                  title="Staff Identity & Personal"
                  textColor={theme.text}
                />

                <View style={styles.gridThree}>
                  <View style={[styles.statTile, { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder }]}>
                    <Text style={[styles.tileLabel, { color: theme.subtext }]}>Staff ID</Text>
                    <Text style={[styles.tileValue, styles.mono, { color: theme.text }]} numberOfLines={1}>
                      {staff.staff_id || 'N/A'}
                    </Text>
                  </View>

                  <View style={[styles.statTile, { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder }]}>
                    <Text style={[styles.tileLabel, { color: theme.subtext }]}>Gender</Text>
                    <Text style={[styles.tileValue, { color: theme.text }]}>
                      {staff.gender_label || 'N/A'}
                    </Text>
                  </View>

                  <View style={[styles.statTile, { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder }]}>
                    <Text style={[styles.tileLabel, { color: theme.subtext }]}>Date of Birth</Text>
                    <Text style={[styles.tileValue, { color: theme.text }]}>
                      {formatDateDisplay(staff.date_of_birth)}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Role & Academic Wings */}
              <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}>
                <SectionHeader
                  icon={<Layers size={16} color={theme.accent} />}
                  title="Role & Wing Assignments"
                  textColor={theme.text}
                />

                {/* Role Classification */}
                <View style={[styles.roleBanner, { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder }]}>
                  <View style={styles.roleLeft}>
                    <User size={16} color={theme.subtext} />
                    <Text style={[styles.roleLabel, { color: theme.subtext }]}>Staff Role</Text>
                  </View>
                  <View style={[styles.roleBadge, { backgroundColor: roleBadgeStyle.bg }]}>
                    <Text style={[styles.roleBadgeText, { color: roleBadgeStyle.fg }]}>
                      {staff.role_classification}
                    </Text>
                  </View>
                </View>

                {/* Wings & Classes */}
                <View style={styles.wingsBlock}>
                  <Text style={[styles.subSectionLabel, { color: theme.subtext }]}>
                    Assigned Wings &amp; Classes
                  </Text>

                  {staff.wings && staff.wings.length > 0 ? (
                    <View style={styles.wingsList}>
                      {staff.wings.map((wing) => (
                        <View
                          key={wing.id}
                          style={[
                            styles.wingCard,
                            { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder },
                          ]}
                        >
                          <View style={styles.wingHeader}>
                            <Text style={[styles.wingName, { color: theme.text }]}>{wing.name}</Text>
                            <View style={[styles.countPill, { backgroundColor: theme.accentBg }]}>
                              <Text style={[styles.countPillText, { color: theme.accent }]}>
                                {wing.classes.length} {wing.classes.length === 1 ? 'Class' : 'Classes'}
                              </Text>
                            </View>
                          </View>

                          {wing.classes.length > 0 ? (
                            <View style={styles.classChipsRow}>
                              {wing.classes.map((cls) => (
                                <View
                                  key={cls}
                                  style={[
                                    styles.classChip,
                                    { backgroundColor: theme.chipBg, borderColor: theme.cardBorder },
                                  ]}
                                >
                                  <Text style={[styles.classChipText, { color: theme.chipText }]}>
                                    {cls}
                                  </Text>
                                </View>
                              ))}
                            </View>
                          ) : (
                            <Text style={[styles.emptyHint, { color: theme.muted }]}>
                              No classes mapped to this wing yet.
                            </Text>
                          )}
                        </View>
                      ))}
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.emptyBox,
                        { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder },
                      ]}
                    >
                      <Text style={[styles.emptyHint, { color: theme.subtext }]}>
                        {staff.is_academic
                          ? 'No specific wings assigned yet.'
                          : 'Not applicable for Non-Academic staff.'}
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Working Hours */}
              <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}>
                <SectionHeader
                  icon={<Clock size={16} color={theme.accent} />}
                  title="Working Hours"
                  textColor={theme.text}
                />

                {staff.working_shifts && staff.working_shifts.length > 0 ? (
                  <View style={styles.shiftsList}>
                    {staff.working_shifts.map((shift, idx) => {
                      const duration = formatShiftDuration(shift.start_time, shift.end_time);
                      return (
                        <View
                          key={`${shift.start_time}-${shift.end_time}-${idx}`}
                          style={[
                            styles.shiftRow,
                            { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder },
                          ]}
                        >
                          <View style={styles.shiftLeft}>
                            <View style={[styles.shiftBadge, { backgroundColor: theme.accentBg }]}>
                              <Text style={[styles.shiftBadgeText, { color: theme.accent }]}>
                                Shift {idx + 1}
                              </Text>
                            </View>
                            <Text style={[styles.shiftTime, styles.mono, { color: theme.text }]}>
                              {formatTime12h(shift.start_time)} – {formatTime12h(shift.end_time)}
                            </Text>
                          </View>
                          {duration && (
                            <Text style={[styles.shiftDuration, { color: theme.subtext }]}>
                              {duration}
                            </Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <View
                    style={[
                      styles.emptyBox,
                      { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder },
                    ]}
                  >
                    <Text style={[styles.emptyHint, { color: theme.subtext }]}>
                      Standard School Hours (Not customized)
                    </Text>
                  </View>
                )}
              </View>
            </>
          )}

          {/* ─── Principal-Specific Onboarding Sections ──────────────────── */}
          {user.role === 1 && (
            <>
              <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}>
                <SectionHeader
                  icon={<Building2 size={16} color={theme.accent} />}
                  title="School Profile"
                  textColor={theme.text}
                />

                {principal ? (
                  <View style={styles.infoList}>
                    <View style={styles.schoolBrandRow}>
                      <Image
                        source={emblemUri ? { uri: emblemUri } : FALLBACK_LOGO}
                        style={styles.schoolLogoThumb}
                      />
                      <View style={styles.flex1}>
                        <Text style={[styles.schoolNameVal, { color: theme.text }]}>
                          {principal.school_name}
                        </Text>
                        <Text style={[styles.schoolCodeVal, styles.mono, { color: theme.subtext }]}>
                          Affiliation Code: {principal.school_code}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />
                    <InfoRow
                      icon={<Mail size={16} color={theme.subtext} />}
                      label="Official School Email"
                      value={principal.school_email || 'Not provided'}
                      theme={theme}
                    />
                    <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />
                    <InfoRow
                      icon={<Phone size={16} color={theme.subtext} />}
                      label="Official School Phone"
                      value={principal.school_phone || 'Not provided'}
                      mono
                      theme={theme}
                    />
                    <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />
                    <InfoRow
                      icon={<MapPin size={16} color={theme.subtext} />}
                      label="Campus Address"
                      value={principal.address || 'Not provided'}
                      theme={theme}
                    />
                    {principal.primary_color && (
                      <>
                        <View style={[styles.rowDivider, { backgroundColor: theme.divider }]} />
                        <View style={styles.infoRowWrap}>
                          <Palette size={16} color={theme.subtext} />
                          <View style={styles.flex1}>
                            <Text style={[styles.infoLabel, { color: theme.subtext }]}>
                              Portal Theme Accent
                            </Text>
                            <View style={styles.colorSwatchRow}>
                              <View
                                style={[
                                  styles.colorDot,
                                  { backgroundColor: principal.primary_color, borderColor: theme.cardBorder },
                                ]}
                              />
                              <Text style={[styles.infoValue, styles.mono, { color: theme.text }]}>
                                {principal.primary_color}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </>
                    )}
                  </View>
                ) : (
                  <View
                    style={[
                      styles.emptyBox,
                      { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder },
                    ]}
                  >
                    <Text style={[styles.emptyHint, { color: theme.subtext }]}>
                      School onboarding setup is pending. Complete onboarding on the web portal.
                    </Text>
                  </View>
                )}
              </View>

              {principal && (
                <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}>
                  <SectionHeader
                    icon={<Layers size={16} color={theme.accent} />}
                    title="School Structure"
                    textColor={theme.text}
                  />

                  <View style={styles.statsRow}>
                    <MiniStat label="Classes" value={principal.total_classes} theme={theme} />
                    <MiniStat label="Sections" value={principal.total_sections} theme={theme} />
                    <MiniStat label="Subjects" value={principal.total_subjects} theme={theme} />
                    <MiniStat label="Houses" value={principal.total_houses} theme={theme} />
                  </View>

                  {principal.wings && principal.wings.length > 0 && (
                    <View style={styles.wingsBlock}>
                      <Text style={[styles.subSectionLabel, { color: theme.subtext }]}>
                        Academic Wings &amp; Classes
                      </Text>
                      <View style={styles.wingsList}>
                        {principal.wings.map((wing) => (
                          <View
                            key={wing.id}
                            style={[
                              styles.wingCard,
                              { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder },
                            ]}
                          >
                            <View style={styles.wingHeader}>
                              <Text style={[styles.wingName, { color: theme.text }]}>{wing.name}</Text>
                              <View style={[styles.countPill, { backgroundColor: theme.accentBg }]}>
                                <Text style={[styles.countPillText, { color: theme.accent }]}>
                                  {wing.classes.length} {wing.classes.length === 1 ? 'Class' : 'Classes'}
                                </Text>
                              </View>
                            </View>
                            <View style={styles.classList}>
                              {wing.classes.map((cls) => {
                                const className = typeof cls === 'string' ? cls : cls.name;
                                const sections = typeof cls === 'string' ? [] : (cls.sections ?? []);
                                const classKey = typeof cls === 'string' ? cls : cls.id;

                                return (
                                  <View
                                    key={classKey}
                                    style={[
                                      styles.classCard,
                                      { backgroundColor: theme.chipBg, borderColor: theme.cardBorder },
                                    ]}
                                  >
                                    <Text style={[styles.classChipText, { color: theme.chipText }]}>
                                      {className}
                                    </Text>
                                    <View style={styles.sectionChipsRow}>
                                      {sections.length > 0 ? (
                                        sections.map((section) => (
                                          <View
                                            key={section}
                                            style={[styles.sectionChip, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}
                                          >
                                            <Text style={[styles.sectionChipText, { color: theme.subtext }]}>Section {section}</Text>
                                          </View>
                                        ))
                                      ) : (
                                        <Text style={[styles.noSectionsText, { color: theme.subtext }]}>No sections</Text>
                                      )}
                                    </View>
                                  </View>
                                );
                              })}
                            </View>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>
              )}
            </>
          )}

          {/* ─── Password & Security Section ─────────────────────────────── */}
          <View style={[styles.card, { backgroundColor: theme.cardBg, borderColor: theme.cardBorder }]}>
            <TouchableOpacity
              onPress={() => {
                setShowPasswordCard((prev) => !prev);
                setPwError('');
                setPwSuccess('');
              }}
              activeOpacity={0.75}
              style={styles.passwordHeaderBtn}
              accessibilityRole="button"
              accessibilityState={{ expanded: showPasswordCard }}
            >
              <View style={styles.passwordHeaderLeft}>
                <View style={[styles.lockCircle, { backgroundColor: theme.accentBg }]}>
                  <KeyRound size={16} color={theme.accent} />
                </View>
                <View>
                  <Text style={[styles.sectionTitle, { color: theme.text }]}>
                    Password &amp; Security
                  </Text>
                  <Text style={[styles.pwSubtext, { color: theme.subtext }]}>
                    Update your login password
                  </Text>
                </View>
              </View>
              {showPasswordCard ? (
                <ChevronUp size={20} color={theme.subtext} />
              ) : (
                <ChevronDown size={20} color={theme.subtext} />
              )}
            </TouchableOpacity>

            {showPasswordCard && (
              <View style={[styles.pwForm, { borderTopColor: theme.divider }]}>
                {!!pwError && (
                  <View
                    accessibilityRole="alert"
                    style={[
                      styles.alertBox,
                      { backgroundColor: theme.errorBg, borderColor: theme.errorBorder },
                    ]}
                  >
                    <AlertCircle size={16} color={theme.errorText} />
                    <Text style={[styles.alertText, { color: theme.errorText }]}>{pwError}</Text>
                  </View>
                )}

                {!!pwSuccess && (
                  <View
                    accessibilityLiveRegion="polite"
                    style={[
                      styles.alertBox,
                      { backgroundColor: theme.successBg, borderColor: theme.successBorder },
                    ]}
                  >
                    <CheckCircle2 size={16} color={theme.successText} />
                    <Text style={[styles.alertText, { color: theme.successText }]}>{pwSuccess}</Text>
                  </View>
                )}

                <PasswordField
                  label="Current Password"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  visible={showCurrentPw}
                  onToggleVisible={() => setShowCurrentPw((v) => !v)}
                  theme={theme}
                />

                <PasswordField
                  label="New Password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  visible={showNewPw}
                  onToggleVisible={() => setShowNewPw((v) => !v)}
                  theme={theme}
                />

                <PasswordField
                  label="Confirm New Password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  visible={showConfirmPw}
                  onToggleVisible={() => setShowConfirmPw((v) => !v)}
                  theme={theme}
                />

                <View style={styles.pwRules}>
                  <ShieldCheck size={14} color={newPassword.length >= 8 ? '#10B981' : theme.muted} />
                  <Text style={[styles.pwRuleText, { color: theme.subtext }]}>
                    Use at least 8 characters. Applies to both Mobile &amp; Web.
                  </Text>
                </View>

                <Pressable
                  onPress={() => void handleUpdatePassword()}
                  disabled={pwBusy}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.updatePwBtn,
                    {
                      backgroundColor: theme.primaryBtn,
                      opacity: pwBusy ? 0.55 : pressed ? 0.88 : 1,
                    },
                  ]}
                >
                  {pwBusy ? (
                    <ActivityIndicator size="small" color={theme.primaryBtnText} />
                  ) : (
                    <>
                      <Lock size={16} color={theme.primaryBtnText} />
                      <Text style={[styles.updatePwText, { color: theme.primaryBtnText }]}>
                        Update Password
                      </Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}
          </View>

          {/* ─── Sign Out Action ─────────────────────────────────────────── */}
          <Pressable
            onPress={confirmSignOut}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.signOutBtn,
              {
                backgroundColor: theme.errorBg,
                borderColor: theme.errorBorder,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <LogOut size={18} color={theme.errorText} />
            <Text style={[styles.signOutText, { color: theme.errorText }]}>Sign out</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function SectionHeader({
  icon,
  title,
  textColor,
}: {
  icon: React.ReactNode;
  title: string;
  textColor: string;
}) {
  return (
    <View style={styles.sectionHeaderRow}>
      {icon}
      <Text style={[styles.sectionTitle, { color: textColor }]}>{title}</Text>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
  mono = false,
  theme,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
  theme: Record<string, string>;
}) {
  return (
    <View style={styles.infoRowWrap}>
      {icon}
      <View style={styles.flex1}>
        <Text style={[styles.infoLabel, { color: theme.subtext }]}>{label}</Text>
        <Text style={[styles.infoValue, mono && styles.mono, { color: theme.text }]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function MiniStat({
  label,
  value,
  theme,
}: {
  label: string;
  value: number;
  theme: Record<string, string>;
}) {
  return (
    <View
      style={[
        styles.miniStatBox,
        { backgroundColor: theme.nestedBg, borderColor: theme.nestedBorder },
      ]}
    >
      <Text style={[styles.miniStatNum, { color: theme.text }]}>{value}</Text>
      <Text style={[styles.miniStatLabel, { color: theme.subtext }]}>{label}</Text>
    </View>
  );
}

function PasswordField({
  label,
  placeholder,
  value,
  onChangeText,
  visible,
  onToggleVisible,
  theme,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  visible: boolean;
  onToggleVisible: () => void;
  theme: Record<string, string>;
}) {
  return (
    <View style={styles.pwFieldGroup}>
      <Text style={[styles.pwLabel, { color: theme.text }]}>{label}</Text>
      <View
        style={[
          styles.pwInputWrap,
          { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
        ]}
      >
        <TextInput
          style={[styles.pwInput, { color: theme.text }]}
          placeholder={placeholder}
          placeholderTextColor={theme.muted}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
        />
        <Pressable
          onPress={onToggleVisible}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={visible ? `Hide ${label}` : `Show ${label}`}
        >
          {visible ? (
            <EyeOff size={18} color={theme.subtext} />
          ) : (
            <Eye size={18} color={theme.subtext} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  mono: { fontVariant: ['tabular-nums'] },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  heroCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    gap: 16,
    ...Platform.select({
      ios: {
        shadowColor: '#1D1A4B',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.14,
        shadowRadius: 16,
      },
      android: { elevation: 3 },
    }),
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    backgroundColor: '#34C759',
    borderWidth: 2.5,
    borderColor: '#1D1A4B',
  },
  heroIdentity: {
    flex: 1,
    gap: 3,
  },
  heroFullName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  designationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroDesignation: {
    color: '#BAE6FD',
    fontSize: 14,
    fontWeight: '700',
  },
  heroSchoolName: {
    color: 'rgba(255,255,255,0.74)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  heroMetaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  activePulseDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#4ADE80',
  },
  heroPillText: {
    color: '#F0F9FF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
  },
  card: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    gap: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 8,
      },
      android: { elevation: 1 },
    }),
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  infoList: {
    gap: 12,
  },
  infoRowWrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  infoLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14.5,
    fontWeight: '700',
    lineHeight: 20,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
  },
  gridThree: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statTile: {
    flexGrow: 1,
    minWidth: '30%',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    gap: 4,
  },
  tileLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  tileValue: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  roleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  roleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  wingsBlock: {
    gap: 10,
  },
  subSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  wingsList: {
    gap: 10,
  },
  wingCard: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    gap: 10,
  },
  wingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  wingName: {
    fontSize: 14.5,
    fontWeight: '800',
    flex: 1,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  classChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  classChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  classChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  classList: {
    gap: 8,
  },
  classCard: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
  },
  sectionChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  sectionChip: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  sectionChipText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  noSectionsText: {
    fontSize: 10.5,
    fontStyle: 'italic',
  },
  emptyBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  emptyHint: {
    fontSize: 13,
    fontWeight: '500',
  },
  shiftsList: {
    gap: 8,
  },
  shiftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  shiftLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  shiftBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  shiftBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  shiftTime: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  shiftDuration: {
    fontSize: 12,
    fontWeight: '700',
  },
  schoolBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  schoolLogoThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  schoolNameVal: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  schoolCodeVal: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
  },
  colorSwatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  colorDot: {
    width: 16,
    height: 16,
    borderRadius: 5,
    borderWidth: 1,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniStatBox: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderWidth: 1,
    alignItems: 'center',
  },
  miniStatNum: {
    fontSize: 17,
    fontWeight: '800',
  },
  miniStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  passwordHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  passwordHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  lockCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pwSubtext: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  pwForm: {
    marginTop: 4,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  pwFieldGroup: {
    gap: 6,
  },
  pwLabel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  pwInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 46,
    gap: 8,
  },
  pwInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  pwRules: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pwRuleText: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  updatePwBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 14,
    minHeight: 48,
    marginTop: 4,
  },
  updatePwText: {
    fontSize: 15,
    fontWeight: '700',
  },
  alertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  alertText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    lineHeight: 18,
  },
  retryLink: {
    fontSize: 13,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 50,
    marginTop: 4,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
