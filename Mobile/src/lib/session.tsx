import { createContext, useContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

type Profile = {
  id: string;
  first_name: string;
  last_name: string;
  school_name: string | null;
  school_primary_color?: string | null;
  school_emblem_url?: string | null;
  email: string;
  login_mobile?: string;
  role: 1 | 2;
  permissions: string[];
};

export type ProfileWing = {
  id: string;
  name: string;
  classes: string[];
};

export type PrincipalClass = {
  id: string;
  name: string;
  sections: string[];
};

export type PrincipalWing = {
  id: string;
  name: string;
  classes: (PrincipalClass | string)[];
};

export type WorkingShift = {
  start_time: string;
  end_time: string;
};

export type StaffProfileDetails = {
  staff_id: string;
  gender: number;
  gender_label: string;
  date_of_birth: string;
  designation: string;
  tag: string;
  department: string | null;
  is_academic: boolean;
  is_non_academic: boolean;
  role_classification: string;
  wings: ProfileWing[];
  working_shifts: WorkingShift[];
  status: string;
  activated_at: string | null;
};

export type PrincipalSchoolDetails = {
  school_id: string;
  school_name: string;
  school_code: string;
  school_email: string | null;
  school_phone: string | null;
  address: string | null;
  primary_color: string | null;
  emblem_url: string | null;
  setup_completed: boolean;
  wings: PrincipalWing[];
  total_classes: number;
  total_sections: number;
  total_subjects: number;
  total_houses: number;
};

export type MyProfileData = {
  id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  designation: string;
  email: string | null;
  login_mobile: string;
  role: 1 | 2;
  is_active: boolean;
  school_setup_completed: boolean;
  school_id: string | null;
  school_name: string | null;
  school_primary_color: string | null;
  school_emblem_url: string | null;
  created_at: string;
  staff_details: StaffProfileDetails | null;
  principal_details: PrincipalSchoolDetails | null;
};

type Credential = { token: string; expires: number; apiBase: string };
type Auth = {
  user: Profile | null;
  loading: boolean;
  restoreError: string;
  signIn(email: string, password: string): Promise<void>;
  getProfile(): Promise<MyProfileData>;
  changePassword(currentPassword: string, newPassword: string, confirmPassword: string): Promise<{ message: string }>;
  resolveAssetUrl(path: string | null | undefined): string | null;
  publishedTimetable(): Promise<import('@/components/timetable/PublishedSchedule').Edition>;
  staffAccess(path: string, init?: RequestInit): Promise<any>;
  staffRequest(path?: string, init?: RequestInit): Promise<any>;
  manageSchool(path: string, init?: RequestInit): Promise<any>;
  chatRequest<T = any>(path: string, init?: RequestInit): Promise<T>;
  chatSocketUrl(): string | null;
  chatSocketToken(): string | null;
  signOut(): Promise<void>;
  restore(): Promise<void>;
};
const Context = createContext<Auth | null>(null);
const key = 'school-lms.mobile.session.v1';
const devHost = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
const api = (process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
  (__DEV__ ? 'http://' + devHost + ':8000/api/v1' : '')).replace(/\/+$/, '');
export function useSession() {
  const auth = useContext(Context);
  if (!auth) throw new Error('Missing session provider');
  return auth;
}
class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
async function request(path: string, init: RequestInit) {
  if (!api || !/^https:\/\//i.test(api) && !(__DEV__ && /^http:\/\//i.test(api))) {
    throw new Error('Configure EXPO_PUBLIC_API_BASE_URL with the school API address.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(api + '/' + path, { ...init, credentials: 'omit', signal: controller.signal });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 429) throw new ApiError(429, 'Too many attempts. Try again later.');
      const detail: unknown = data?.detail;
      if (typeof detail === 'string') throw new ApiError(response.status, detail);
      if (Array.isArray(detail)) {
        const messages = detail.flatMap(issue => typeof issue?.msg === 'string' ? [issue.msg] : []);
        if (messages.length) throw new ApiError(response.status, messages.join('\n'));
      }
      const action = path === 'auth/login' ? 'Sign-in is temporarily unavailable' : 'The school server could not complete this request';
      throw new ApiError(response.status, `${action} (HTTP ${response.status}). Try again.`);
    }
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error('Unable to reach the school server. Check your connection and try again.');
  } finally { clearTimeout(timer); }
}
const bearer = (token: string) => ({ Authorization: 'Bearer ' + token });
function checkProfile(user: Profile | null): Profile {
  if (!user?.id || (user.role !== 1 && user.role !== 2)) throw new ApiError(403, 'A principal or active staff account is required.');
  return user;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [restoreError, setRestoreError] = useState('');
  const current = useRef<Credential | null>(null);
  const generation = useRef(0);
  // Serialize persistence so a slow write cannot undo a later logout.
  const writes = useRef(Promise.resolve());
  function persist(value: Credential | null) {
    if (Platform.OS === 'web') return Promise.resolve();
    writes.current = writes.current.catch(() => {}).then(() => value
      ? SecureStore.setItemAsync(key, JSON.stringify(value), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY })
      : SecureStore.deleteItemAsync(key));
    return writes.current;
  }
  const getProfile = useCallback(async (): Promise<MyProfileData> => {
    const credential = current.current;
    if (!credential) throw new Error('Sign in to view your profile.');
    const profile = await request('auth/profile', { headers: bearer(credential.token) });
    if (current.current !== credential) throw new Error('Your session changed.');
    return profile;
  }, []);

  const changePassword = useCallback(async (
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ): Promise<{ message: string }> => {
    const credential = current.current;
    if (!credential) throw new Error('Sign in to update your password.');
    const result = await request('auth/change-password', {
      method: 'POST',
      headers: { ...bearer(credential.token), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      }),
    });
    if (current.current !== credential) throw new Error('Your session changed.');
    return result;
  }, []);

  const resolveAssetUrl = useCallback((path: string | null | undefined): string | null => {
    if (!path) return null;
    if (/^https?:\/\//i.test(path)) return path;
    const base = api.replace(/\/api\/v1$/, '');
    if (!base) return null;
    return base + (path.startsWith('/') ? path : '/' + path);
  }, []);

  const publishedTimetable = useCallback(async () => {
    const credential = current.current;
    if (!credential) throw new Error('Sign in to view your timetable.');
    const edition = await request('timetable/published?compact=true', { headers: bearer(credential.token) });
    if (current.current !== credential) throw new Error('Your session changed.');
    return edition;
  }, []);
  async function staffAccess(path: string, init: RequestInit = {}) {
    const credential = current.current;
    if (!credential || user?.role !== 1) throw new Error('Principal access required.');
    const result = await request('staff/access' + path, {
      ...init, headers: { ...bearer(credential.token), 'Content-Type': 'application/json' },
    });
    if (current.current !== credential) throw new Error('Your session changed.');
    return result;
  }
  const staffRequest = useCallback(async (path = '', init: RequestInit = {}) => {
    const credential = current.current;
    if (!credential || !user?.permissions?.includes('MANAGE_STAFF')) {
      throw new Error('Manage Staff access required.');
    }
    let result;
    try {
      result = await request('staff' + path, {
        ...init,
        headers: { ...bearer(credential.token), 'Content-Type': 'application/json', ...init.headers },
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 403) {
        void restore();
        throw new Error('Your Manage Staff access changed. Returning to Home.');
      }
      throw error;
    }
    if (current.current !== credential) throw new Error('Your session changed.');
    return result;
  }, [user]);
  async function manageSchool(path: string, init: RequestInit = {}) {
    const credential = current.current;
    if (!credential || user?.role !== 1) throw new Error('Principal access required.');
    const result = await request('school' + path, {
      ...init,
      headers: { ...bearer(credential.token), 'Content-Type': 'application/json', ...init.headers },
    });
    if (current.current !== credential) throw new Error('Your session changed.');
    return result;
  }
  const chatRequest = useCallback(async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
    const credential = current.current;
    if (!credential || !user || credential.expires <= Date.now()) throw new Error('Sign in to use chat.');
    const headers = new Headers(init.headers);
    headers.set('Authorization', 'Bearer ' + credential.token);
    if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    const result = await request('chat' + path, {
      ...init,
      headers,
    });
    if (current.current !== credential) throw new Error('Your session changed.');
    return result as T;
  }, [user]);
  const chatSocketUrl = useCallback(() => {
    const credential = current.current;
    if (!credential || credential.expires <= Date.now() || !api || Platform.OS === 'web') return null;
    const socketBase = credential.apiBase.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
    const url = new URL(socketBase + '/ws/chat');
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return url.toString();
  }, []);
  const chatSocketToken = useCallback(() => {
    const credential = current.current;
    return credential && credential.expires > Date.now() ? credential.token : null;
  }, []);
  async function signOut() {
    ++generation.current;
    const previous = current.current;
    current.current = null;
    setUser(null);
    setRestoreError('');
    setLoading(false);
    if (previous) void request('auth/logout', { method: 'POST', headers: bearer(previous.token) }).catch(() => {});
    await persist(null).catch(() => setRestoreError('Could not clear the saved session. Retry sign-out.'));
  }
  async function restore() {
    const id = ++generation.current;
    setLoading(true);
    setRestoreError('');
    try {
      let saved = current.current;
      if (!saved && Platform.OS !== 'web') {
        const raw = await SecureStore.getItemAsync(key);
        if (raw) saved = JSON.parse(raw);
      }
      if (generation.current !== id) return;
      if (!saved) return;
      if (saved.apiBase !== api) {
        current.current = null;
        await signOut();
        return;
      }
      current.current = saved;
      if (!saved.token || !Number.isFinite(saved.expires) || saved.expires <= Date.now()) { await signOut(); return; }
      const profile = checkProfile(await request('auth/me', { headers: bearer(saved.token) }));
      if (generation.current === id) setUser(profile);
    } catch (error) {
      if (id !== generation.current) return;
      if (error instanceof ApiError && [401, 403].includes(error.status)) await signOut();
      else setRestoreError('Could not verify your school session. Check your connection and retry.');
    } finally { if (generation.current === id) setLoading(false); }
  }
  async function signIn(email: string, password: string) {
    const id = ++generation.current;
    const started = Date.now();
    const data = await request('auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-LMS-Session': 'mobile' },
      body: JSON.stringify({ email: email.trim(), password }) });
    const profile = checkProfile(data?.user);
    if (!data.access_token?.startsWith('mobile.') || !(data.expires_in > 0)) throw new Error('This server needs the mobile login update.');
    const saved = { token: data.access_token, expires: started + data.expires_in * 1000, apiBase: api };
    if (id !== generation.current) return;
    current.current = saved;
    try { await persist(saved); } catch { await signOut(); throw new Error('Could not save your session securely. Sign in again.'); }
    if (id === generation.current) setUser(profile);
  }
  useEffect(() => {
    void restore();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && current.current) void restore();
    });
    return () => { sub.remove(); ++generation.current; };
  }, []);
  useEffect(() => {
    if (!user || !current.current) return;
    const timer = setTimeout(() => void signOut(), Math.max(0, current.current.expires - Date.now()));
    return () => clearTimeout(timer);
  }, [user]);
  return <Context.Provider value={{ user, loading, restoreError, signIn, signOut, restore, staffAccess, staffRequest, manageSchool, chatRequest, chatSocketUrl, chatSocketToken, publishedTimetable, getProfile, changePassword, resolveAssetUrl }}>{children}</Context.Provider>;
}
