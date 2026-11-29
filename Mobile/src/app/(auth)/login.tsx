import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';

export default function Login() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  async function submit() {
    if (pending.current || !email.trim() || !password) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try { await signIn(email, password); }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to sign in.'); }
    finally { pending.current = false; setBusy(false); }
  }
  return <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.form}>
        <Text style={s.title}>School sign-in</Text>
        <Text style={s.hint}>Use the email and password you use on the school website.</Text>
        <Text style={s.label}>Email address</Text>
        <TextInput style={s.input} accessibilityLabel="Email address" value={email} onChangeText={setEmail}
          autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address"
          returnKeyType="next" onSubmitEditing={() => passwordInput.current?.focus()} />
        <Text style={s.label}>Password</Text>
        <TextInput ref={passwordInput} style={s.input} accessibilityLabel="Password" value={password}
          onChangeText={setPassword} autoCapitalize="none" secureTextEntry autoComplete="current-password" returnKeyType="go" onSubmitEditing={submit} />
        {!!error && <Text accessibilityRole="alert" style={{ color: '#a21b25', marginTop: 12 }}>{error}</Text>}
        <Pressable accessibilityRole="button" disabled={busy || !email.trim() || !password} onPress={submit}
          style={[s.button, { opacity: busy || !email.trim() || !password ? 0.6 : 1 }]}>
          <Text style={s.action}>{busy ? 'Signing in…' : 'Sign in'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
const s = StyleSheet.create({
  form: { flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 480, alignSelf: 'center', padding: 24 },
  title: { fontSize: 30, fontWeight: '700', color: '#00355f' }, hint: { fontSize: 16, color: '#465464', marginTop: 8, marginBottom: 12 },
  label: { fontSize: 15, fontWeight: '600', marginTop: 16, marginBottom: 6 }, input: { fontSize: 17, borderWidth: 1, borderColor: '#8292a2', borderRadius: 10, padding: 14 },
  button: { backgroundColor: '#00355f', borderRadius: 24, padding: 15, marginTop: 24 }, action: { color: 'white', textAlign: 'center', fontSize: 16, fontWeight: '600' },
});
