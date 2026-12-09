import { create } from 'zustand';
import { DEMO_ACCOUNTS } from '@/data';
import { readStorage, writeStorage } from '@/services/local';
import { User, UserRole } from '@/types';

const AUTH_KEY = 'current_user_v2';

interface AuthState {
  user: User | null;
  loginWithCredentials: (email: string, password: string) => { ok: boolean; error?: string };
  loginAsRole: (role: UserRole) => void;
  logout: () => void;
}

function getInitialUser(): User | null {
  if (typeof window === 'undefined') return null;
  const stored = readStorage<User | null | 'signed_out'>(AUTH_KEY, null);
  if (stored === 'signed_out') return null;
  if (stored) return stored;
  return DEMO_ACCOUNTS[0].user;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: getInitialUser(),
  loginWithCredentials: (email, password) => {
    const normalized = email.trim().toLowerCase();
    const account = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === normalized);
    if (!account) {
      return { ok: false, error: 'Account not found. Use student@kairo.demo or staff@kairo.demo.' };
    }
    if (account.password !== password) {
      return { ok: false, error: 'Invalid password for demo account.' };
    }
    writeStorage(AUTH_KEY, account.user);
    set({ user: account.user });
    return { ok: true };
  },
  loginAsRole: (role) => {
    const account = DEMO_ACCOUNTS.find((a) => a.user.role === role) ?? DEMO_ACCOUNTS[0];
    writeStorage(AUTH_KEY, account.user);
    set({ user: account.user });
  },
  logout: () => {
    writeStorage(AUTH_KEY, 'signed_out');
    set({ user: null });
  },
}));
