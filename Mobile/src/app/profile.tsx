import { useRouter } from 'expo-router';
import { ProfileScreenContent } from '@/components/profile/ProfileScreenContent';

export default function ProfileScreen() {
  const router = useRouter();
  return <ProfileScreenContent onBack={() => router.back()} mode="screen" />;
}
