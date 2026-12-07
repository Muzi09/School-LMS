import { Modal } from 'react-native';
import { useSession } from '@/lib/session';
import { ProfileScreenContent } from './ProfileScreenContent';

export function AccountModal({ visible, onClose }: { visible: boolean; onClose(): void }) {
  const { user } = useSession();
  if (!user) return null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ProfileScreenContent onBack={onClose} mode="modal" />
    </Modal>
  );
}
