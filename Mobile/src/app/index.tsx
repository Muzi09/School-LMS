import { Redirect } from 'expo-router';
import { useSession } from '@/lib/session';
import Login from './(auth)/login';
export default function Index() {
  const { user } = useSession();
  if (!user) return <Login />;
  return <Redirect href={user.role === 1 ? '/principal' : '/teacher'} />;
}
