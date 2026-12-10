import { describe, expect, it } from 'vitest';
import { useAuthStore } from '@/stores/authStore';

describe('Demo Authentication Store', () => {
  it('starts signed out by default and validates student, faculty, and staff credentials', () => {
    const store = useAuthStore.getState();
    expect(store.user).toBeNull();

    const badPass = store.loginWithCredentials('student@kairo.demo', 'wrong');
    expect(badPass.ok).toBe(false);

    const okStudent = store.loginWithCredentials('student@kairo.demo', 'Student123');
    expect(okStudent.ok).toBe(true);
    expect(useAuthStore.getState().user?.role).toBe('student');

    const okFaculty = store.loginWithCredentials('faculty@kairo.demo', 'Faculty123');
    expect(okFaculty.ok).toBe(true);
    expect(useAuthStore.getState().user?.role).toBe('faculty');

    const okStaff = store.loginWithCredentials('staff@kairo.demo', 'Staff123');
    expect(okStaff.ok).toBe(true);
    expect(useAuthStore.getState().user?.role).toBe('staff');
  });
});
