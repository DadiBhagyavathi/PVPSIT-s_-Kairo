import { describe, expect, it } from 'vitest';
import { useAuthStore } from '@/stores/authStore';

describe('Demo Authentication Store', () => {
  it('validates student@kairo.demo and staff@kairo.demo demo credentials', () => {
    const store = useAuthStore.getState();

    const badPass = store.loginWithCredentials('student@kairo.demo', 'wrong');
    expect(badPass.ok).toBe(false);

    const okStudent = store.loginWithCredentials('student@kairo.demo', 'Student123');
    expect(okStudent.ok).toBe(true);
    expect(useAuthStore.getState().user?.role).toBe('student');

    const okStaff = store.loginWithCredentials('staff@kairo.demo', 'Staff123');
    expect(okStaff.ok).toBe(true);
    expect(useAuthStore.getState().user?.role).toBe('staff');
  });
});
