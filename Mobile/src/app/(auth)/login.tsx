import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient as SvgLinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { AlertCircle, ArrowRight, Eye, EyeOff, MapPin } from 'lucide-react-native';
import { useSession } from '@/lib/session';
import { useColorScheme } from '@/hooks/use-color-scheme';

const SCHOOL_CREST = require('@/assets/images/ideal-logo.jpg');
const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FloatingAuthFieldProps {
  inputRef?: React.RefObject<ComponentRef<typeof TextInput> | null>;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  onBlur: () => void;
  error?: string | null;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  autoComplete?: 'email' | 'current-password';
  returnKeyType?: 'next' | 'go';
  onSubmitEditing?: () => void;
  trailingAction?: ReactNode;
  isDark: boolean;
}

function FloatingAuthField({
  inputRef,
  label,
  value,
  onChangeText,
  onBlur,
  error = null,
  secureTextEntry = false,
  keyboardType = 'default',
  autoComplete,
  returnKeyType = 'next',
  onSubmitEditing,
  trailingAction = null,
  isDark,
}: FloatingAuthFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const isFloating = isFocused || value.length > 0;

  const floatProgress = useSharedValue(isFloating ? 1 : 0);
  const focusProgress = useSharedValue(0);

  useEffect(() => {
    floatProgress.value = withTiming(isFloating ? 1 : 0, { duration: 160 });
  }, [isFloating, floatProgress]);

  useEffect(() => {
    focusProgress.value = withTiming(isFocused ? 1 : 0, { duration: 160 });
  }, [isFocused, focusProgress]);

  const palette = isDark
    ? {
        bg: '#0F172A',
        borderIdle: '#263249',
        borderFocus: '#818CF8',
        borderError: '#F87171',
        haloFocus: 'rgba(129, 140, 248, 0.22)',
        haloError: 'rgba(248, 113, 113, 0.20)',
        text: '#F8FAFC',
        labelIdle: '#94A3B8',
        labelFocus: '#A5B4FC',
        errorText: '#FCA5A5',
      }
    : {
        bg: '#FFFFFF',
        borderIdle: '#E2E8F0',
        borderFocus: '#312E73',
        borderError: '#DC2626',
        haloFocus: 'rgba(49, 46, 115, 0.14)',
        haloError: 'rgba(220, 38, 38, 0.14)',
        text: '#0F172A',
        labelIdle: '#64748B',
        labelFocus: '#312E73',
        errorText: '#DC2626',
      };

  const labelStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(floatProgress.value, [0, 1], [0, -12]) },
    ],
    fontSize: interpolate(floatProgress.value, [0, 1], [15, 11.5]),
  }));

  const boxStyle = useAnimatedStyle(() => {
    const borderColor = error
      ? palette.borderError
      : interpolateColor(
          focusProgress.value,
          [0, 1],
          [palette.borderIdle, palette.borderFocus],
        );
    return { borderColor };
  });

  const hasTrailing = Boolean(trailingAction) || Boolean(error);
  const labelColor = error
    ? palette.borderError
    : isFocused
      ? palette.labelFocus
      : palette.labelIdle;

  return (
    <View>
      <View
        style={[
          styles.fieldOuterHalo,
          {
            backgroundColor: error
              ? palette.haloError
              : isFocused
                ? palette.haloFocus
                : 'transparent',
          },
        ]}
      >
        <Animated.View
          style={[
            styles.fieldBox,
            { backgroundColor: palette.bg },
            boxStyle,
          ]}
        >
          <View pointerEvents="none" style={styles.floatingLabelAnchor}>
            <Animated.Text
              style={[
                styles.floatingLabel,
                {
                  color: labelColor,
                  fontWeight: isFloating ? '600' : '400',
                },
                labelStyle,
              ]}
            >
              {label}
            </Animated.Text>
          </View>

          <TextInput
            ref={inputRef}
            accessibilityLabel={label}
            value={value}
            onChangeText={onChangeText}
            onFocus={() => setIsFocused(true)}
            onBlur={() => {
              setIsFocused(false);
              onBlur();
            }}
            secureTextEntry={secureTextEntry}
            keyboardType={keyboardType}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={autoComplete}
            returnKeyType={returnKeyType}
            onSubmitEditing={onSubmitEditing}
            style={[
              styles.fieldInput,
              {
                color: palette.text,
                paddingRight: error && trailingAction ? 74 : hasTrailing ? 46 : 16,
              },
            ]}
          />

          {hasTrailing && (
            <View style={styles.trailingSlot}>
              {error && (
                <AlertCircle
                  size={18}
                  color={palette.borderError}
                  accessibilityElementsHidden
                />
              )}
              {trailingAction}
            </View>
          )}
        </Animated.View>
      </View>

      {!!error && (
        <Text accessibilityRole="alert" style={[styles.fieldErrorText, { color: palette.errorText }]}>
          {error}
        </Text>
      )}
    </View>
  );
}

export default function Login() {
  const { signIn } = useSession();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const pending = useRef(false);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const buttonScale = useSharedValue(1);

  const emailClean = email.trim();
  const passwordSecret = password.trim();

  // Exact match to Web Login.jsx validation & disabled behavior
  const emailError =
    emailTouched && emailClean.length > 0 && !SIMPLE_EMAIL_REGEX.test(emailClean)
      ? 'Invalid email format'
      : null;

  const hasBothCredentials = emailClean.length > 0 && passwordSecret.length > 0;
  const isSubmitDisabled = !hasBothCredentials || isSubmitting;

  const buttonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  async function submit() {
    if (pending.current || !hasBothCredentials) return;
    if (!SIMPLE_EMAIL_REGEX.test(emailClean)) {
      setEmailTouched(true);
      emailInput.current?.focus();
      return;
    }

    pending.current = true;
    setServerError(null);
    setIsSubmitting(true);
    try {
      await signIn(emailClean, passwordSecret);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  const sheetTheme = isDark
    ? {
        pageBg: '#121036',
        sheetBg: '#090D16',
        sheetBorder: '#1E293B',
        title: '#F8FAFC',
        subtitle: '#94A3B8',
        errorBg: 'rgba(239, 68, 68, 0.14)',
        errorBorder: 'rgba(248, 113, 113, 0.30)',
        errorText: '#FCA5A5',
        eyeColor: '#94A3B8',
        footerText: '#64748B',
      }
    : {
        pageBg: '#1D1A4B',
        sheetBg: '#FFFFFF',
        sheetBorder: 'rgba(255, 255, 255, 0.8)',
        title: '#0F172A',
        subtitle: '#64748B',
        errorBg: '#FEF2F2',
        errorBorder: '#FECACA',
        errorText: '#DC2626',
        eyeColor: '#64748B',
        footerText: '#94A3B8',
      };

  return (
    <View style={[styles.root, { backgroundColor: sheetTheme.pageBg }]}>
      <StatusBar style="light" />
      {/* ─── Ambient Full-Bleed Indigo Background with Glows & Orbital Rings ─── */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <SvgLinearGradient id="heroBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#16133D" />
              <Stop offset="55%" stopColor="#312E73" />
              <Stop offset="100%" stopColor="#211D52" />
            </SvgLinearGradient>
            <RadialGradient id="limeGlow" cx="88%" cy="8%" r="48%">
              <Stop offset="0%" stopColor="#BAD701" stopOpacity="0.22" />
              <Stop offset="100%" stopColor="#BAD701" stopOpacity="0" />
            </RadialGradient>
            <RadialGradient id="orangeGlow" cx="10%" cy="42%" r="44%">
              <Stop offset="0%" stopColor="#EA520F" stopOpacity="0.22" />
              <Stop offset="100%" stopColor="#EA520F" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroBgGrad)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#limeGlow)" />
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#orangeGlow)" />
        </Svg>
      </View>

      <SafeAreaView edges={['top']} style={styles.flex1}>
        <KeyboardAvoidingView
          style={styles.flex1}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
            contentContainerStyle={styles.scrollGrow}
          >
            {/* ─── Upper Brand Showcase ──────────────────────────────────── */}
            <View style={styles.brandShowcase}>
              {/* Concentric Crest Rings */}
              <View pointerEvents="none" style={styles.ringsLayer}>
                <View style={[styles.orbitalRing, styles.orbitalRingInner]} />
                <View style={[styles.orbitalRing, styles.orbitalRingOuter]} />
              </View>

              {/* Featured Crest with Tri-Color Gradient Halo */}
              <View style={styles.crestWrapper}>
                <View style={styles.crestAmbientGlow} />
                <Svg width={104} height={104} style={StyleSheet.absoluteFill}>
                  <Defs>
                    <SvgLinearGradient id="badgeRim" x1="0%" y1="100%" x2="100%" y2="0%">
                      <Stop offset="0%" stopColor="#312E73" />
                      <Stop offset="50%" stopColor="#BAD701" />
                      <Stop offset="100%" stopColor="#EA520F" />
                    </SvgLinearGradient>
                  </Defs>
                  <Circle cx={52} cy={52} r={50} fill="url(#badgeRim)" />
                </Svg>
                <View style={styles.crestInnerCircle}>
                  <Image
                    source={SCHOOL_CREST}
                    style={styles.crestImage}
                    accessibilityLabel="Ideal International School Logo"
                  />
                </View>
              </View>

              <Text style={styles.schoolTitle}>Ideal International School</Text>

              <View style={styles.locationPill}>
                <MapPin size={13} color="#BAD701" />
                <Text style={styles.locationText}>Indore</Text>
              </View>

              {/* School Motto Triad */}
              <View style={styles.mottoBar}>
                <View style={styles.mottoItem}>
                  <View style={[styles.mottoDot, { backgroundColor: '#818CF8' }]} />
                  <Text style={styles.mottoWord}>IGNITE</Text>
                </View>
                <View style={styles.mottoItem}>
                  <View style={[styles.mottoDot, { backgroundColor: '#BAD701' }]} />
                  <Text style={styles.mottoWord}>INNOVATE</Text>
                </View>
                <View style={styles.mottoItem}>
                  <View style={[styles.mottoDot, { backgroundColor: '#EA520F' }]} />
                  <Text style={styles.mottoWord}>INITIATE</Text>
                </View>
              </View>
            </View>

            {/* ─── Sculpted Elevated Sign-In Surface ─────────────────────── */}
            <View
              style={[
                styles.sheetContainer,
                {
                  backgroundColor: sheetTheme.sheetBg,
                  borderColor: sheetTheme.sheetBorder,
                  paddingBottom: Math.max(insets.bottom, 24) + 12,
                },
              ]}
            >
              <View style={styles.sheetInner}>
                <View style={styles.welcomeBlock}>
                  <Text
                    accessibilityRole="header"
                    style={[styles.welcomeTitle, { color: sheetTheme.title }]}
                  >
                    Welcome back
                  </Text>
                  <Text style={[styles.welcomeSubtitle, { color: sheetTheme.subtitle }]}>
                    Sign in with your school credentials to continue
                  </Text>
                </View>

                {/* Server Error Banner */}
                {!!serverError && (
                  <View
                    accessibilityRole="alert"
                    style={[
                      styles.serverErrorBox,
                      {
                        backgroundColor: sheetTheme.errorBg,
                        borderColor: sheetTheme.errorBorder,
                      },
                    ]}
                  >
                    <AlertCircle size={17} color={sheetTheme.errorText} style={{ marginTop: 1 }} />
                    <Text style={[styles.serverErrorText, { color: sheetTheme.errorText }]}>
                      {serverError}
                    </Text>
                  </View>
                )}

                <View style={styles.fieldsStack}>
                  <FloatingAuthField
                    inputRef={emailInput}
                    label="Email address"
                    value={email}
                    onChangeText={(text) => {
                      setEmail(text);
                      if (serverError) setServerError(null);
                    }}
                    onBlur={() => setEmailTouched(true)}
                    error={emailError}
                    keyboardType="email-address"
                    autoComplete="email"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordInput.current?.focus()}
                    isDark={isDark}
                  />

                  <FloatingAuthField
                    inputRef={passwordInput}
                    label="Password"
                    value={password}
                    onChangeText={(text) => {
                      setPassword(text);
                      if (serverError) setServerError(null);
                    }}
                    onBlur={() => {}}
                    error={null}
                    secureTextEntry={!showPassword}
                    autoComplete="current-password"
                    returnKeyType="go"
                    onSubmitEditing={submit}
                    isDark={isDark}
                    trailingAction={
                      password.length > 0 ? (
                        <Pressable
                          onPress={() => setShowPassword((prev) => !prev)}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                          style={({ pressed }) => [
                            styles.eyeBtn,
                            pressed && { opacity: 0.65 },
                          ]}
                        >
                          {showPassword ? (
                            <EyeOff size={18} color={sheetTheme.eyeColor} />
                          ) : (
                            <Eye size={18} color={sheetTheme.eyeColor} />
                          )}
                        </Pressable>
                      ) : null
                    }
                  />
                </View>

                {/* Primary Indigo CTA */}
                <Animated.View style={buttonAnimStyle}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={isSubmitting ? 'Signing in' : 'Sign in'}
                    disabled={isSubmitDisabled}
                    onPress={submit}
                    onPressIn={() => {
                      if (!isSubmitDisabled) {
                        buttonScale.value = withSpring(0.98, { damping: 16, stiffness: 300 });
                      }
                    }}
                    onPressOut={() => {
                      buttonScale.value = withSpring(1, { damping: 16, stiffness: 300 });
                    }}
                    style={[
                      styles.submitBtn,
                      isSubmitDisabled ? styles.submitBtnDisabled : styles.submitBtnEnabled,
                    ]}
                  >
                    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                      <Svg width="100%" height="100%" preserveAspectRatio="none">
                        <Defs>
                          <SvgLinearGradient id="ctaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <Stop offset="0%" stopColor="#312E73" />
                            <Stop offset="100%" stopColor="#433FA0" />
                          </SvgLinearGradient>
                        </Defs>
                        <Rect x="0" y="0" width="100%" height="100%" rx={14} fill="url(#ctaGrad)" />
                      </Svg>
                    </View>

                    {isSubmitting ? (
                      <View style={styles.btnInner}>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                        <Text style={styles.btnLabel}>Signing in...</Text>
                      </View>
                    ) : (
                      <View style={styles.btnInner}>
                        <Text style={styles.btnLabel}>Sign In</Text>
                        <ArrowRight size={16} color="#FFFFFF" strokeWidth={2.4} />
                      </View>
                    )}
                  </Pressable>
                </Animated.View>

                <Text style={[styles.campusFooter, { color: sheetTheme.footerText }]}>
                  Ideal International School · Digital Campus
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  scrollGrow: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  brandShowcase: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 26,
    paddingBottom: 30,
    paddingHorizontal: 24,
    position: 'relative',
  },
  ringsLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitalRing: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
  },
  orbitalRingInner: {
    width: 210,
    height: 210,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  orbitalRingOuter: {
    width: 296,
    height: 296,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  crestWrapper: {
    width: 104,
    height: 104,
    borderRadius: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  crestAmbientGlow: {
    position: 'absolute',
    width: 118,
    height: 118,
    borderRadius: 59,
    backgroundColor: 'rgba(186, 215, 1, 0.18)',
  },
  crestInnerCircle: {
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: '#FFFFFF',
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  crestImage: {
    width: '100%',
    height: '100%',
    borderRadius: 46,
    resizeMode: 'contain',
  },
  schoolTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  locationPill: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  locationText: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontSize: 12,
    fontWeight: '600',
  },
  mottoBar: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  mottoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mottoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  mottoWord: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  sheetContainer: {
    flex: 1,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    paddingHorizontal: 24,
    paddingTop: 30,
    ...Platform.select({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: -8 },
        shadowOpacity: 0.18,
        shadowRadius: 20,
      },
      android: {
        elevation: 14,
      },
    }),
  },
  sheetInner: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  welcomeBlock: {
    marginBottom: 22,
  },
  welcomeTitle: {
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  welcomeSubtitle: {
    fontSize: 14,
    marginTop: 4,
    lineHeight: 20,
  },
  serverErrorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 18,
  },
  serverErrorText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 19,
  },
  fieldsStack: {
    gap: 12,
  },
  fieldOuterHalo: {
    borderRadius: 17,
    padding: 3,
  },
  fieldBox: {
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    justifyContent: 'center',
    position: 'relative',
  },
  floatingLabelAnchor: {
    position: 'absolute',
    left: 16,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  floatingLabel: {
    letterSpacing: 0.1,
  },
  fieldInput: {
    height: '100%',
    paddingLeft: 16,
    paddingTop: 20,
    paddingBottom: 6,
    fontSize: 15.5,
  },
  trailingSlot: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eyeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldErrorText: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 5,
    paddingLeft: 6,
  },
  submitBtn: {
    height: 50,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitBtnEnabled: {
    opacity: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#312E73',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.28,
        shadowRadius: 14,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnLabel: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  campusFooter: {
    textAlign: 'center',
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 26,
    letterSpacing: 0.2,
  },
});
