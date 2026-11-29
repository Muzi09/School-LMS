import { Tabs } from 'expo-router';
import TeacherTabBar from '@/components/teacher-tab-bar';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function TeacherTabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TeacherTabBar {...props} />}
    >
      {/* Two buttons only: Chat on left side and Home button on right side */}
      <Tabs.Screen name="chat" options={{ title: 'Chat' }} />
      <Tabs.Screen name="index" options={{ title: 'Home' }} />

      {/* Accessible via route without showing in tab bar */}
      <Tabs.Screen
        name="attendance"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="homework"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="my-classes"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}
