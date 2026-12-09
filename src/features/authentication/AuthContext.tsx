import React from 'react';
import { useAuthStore } from '@/stores/authStore';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <>{children}</>;
};

export function useAuth() {
  return useAuthStore();
}
