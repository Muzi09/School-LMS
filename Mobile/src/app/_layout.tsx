import '../global.css';
import { Stack } from 'expo-router';
import { ActivityIndicator, Button, Text, View } from 'react-native';
import { SessionProvider, useSession } from '@/lib/session';
import { ChatProvider } from '@/lib/chat';

export const unstable_settings = { anchor: 'index' };

function Routes() {
  const { user, loading, restoreError, restore, signOut } = useSession();
  if (loading || restoreError) return <View style={{ flex: 1, padding: 24, gap: 16, justifyContent: 'center' }}>
    {loading ? <ActivityIndicator accessibilityLabel="Checking session" /> : <>
      <Text>{restoreError}</Text><Button title="Retry" onPress={restore} /><Button title="Sign out" onPress={signOut} />
    </>}
  </View>;
  return <Stack key={user?.id ?? 'signed-out'} screenOptions={{ headerShown: false }}>
    <Stack.Screen name="index" />
    <Stack.Protected guard={!user}><Stack.Screen name="(auth)" /></Stack.Protected>
    <Stack.Protected guard={user?.role === 1}>
      <Stack.Screen name="staff-access" options={{ headerShown: true, title: "Staff access" }} /><Stack.Screen name="manage-school" /><Stack.Screen name="principal" /><Stack.Screen name="timetable" />
    </Stack.Protected>
    <Stack.Protected guard={user?.role === 2}>
      <Stack.Screen name="teacher" /><Stack.Screen name="teacher-timetable" /><Stack.Screen name="mark-attendance" />
      <Stack.Screen name="exam" /><Stack.Screen name="test" /><Stack.Screen name="study-material" />
    </Stack.Protected>
    <Stack.Protected guard={!!user}>
      <Stack.Screen name="profile" />
      <Stack.Screen name="live-timetable" />
      <Stack.Screen name="chat-detail" /><Stack.Screen name="group-chat" /><Stack.Screen name="broadcast-channel" />
      <Stack.Screen name="curriculum" /><Stack.Screen name="curriculum-book" /><Stack.Screen name="curriculum-builder" />
    </Stack.Protected>
    <Stack.Protected guard={user?.permissions?.includes('MANAGE_STAFF') === true}>
      <Stack.Screen name="manage-staff" />
    </Stack.Protected>
  </Stack>;
}
export default function Root() { return <SessionProvider><ChatProvider><Routes /></ChatProvider></SessionProvider>; }
