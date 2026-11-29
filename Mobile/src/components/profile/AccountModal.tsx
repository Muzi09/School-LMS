import { Modal, View, Text, Button } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';

export function AccountModal({ visible, onClose }: { visible: boolean; onClose(): void }) {
  const { user, signOut } = useSession();
  if (!user) return null;
  return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
    <SafeAreaView style={{ flex: 1, padding: 24 }}>
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 26, fontWeight: '700' }}>{user.first_name} {user.last_name}</Text>
        <Text>{user.role === 1 ? 'Principal' : 'Teacher'} · {user.school_name}</Text>
        <Text>{user.email}</Text>
        <Button title="Sign out" onPress={() => { onClose(); void signOut(); }} />
        <Button title="Close" onPress={onClose} />
      </View>
    </SafeAreaView>
  </Modal>;
}
