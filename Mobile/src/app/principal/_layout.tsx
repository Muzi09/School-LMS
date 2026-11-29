import { Tabs } from 'expo-router';
import PrincipalTabBar from '@/components/principal-tab-bar';

export const unstable_settings = {
  initialRouteName: 'index',
};

export default function PrincipalTabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <PrincipalTabBar {...props} />}
    >
      {/* Order: Chat (left), Home (right) - identical to Teacher */}
      <Tabs.Screen name="chat" options={{ title: 'Chat' }} />
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="staff" options={{ href: null }} />
      <Tabs.Screen name="attendance" options={{ href: null }} />
    </Tabs>
  );
}
