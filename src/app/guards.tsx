import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button, Card } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { UserRole } from '@/types';

export const RequireAuth: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
};

export const RequireRole: React.FC<{ roles: UserRole[]; children: React.ReactNode }> = ({
  roles,
  children,
}) => {
  const { user, logout } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!roles.includes(user.role)) {
    return (
      <Card>
        <div style={{ display: 'grid', gap: '12px', justifyItems: 'start', padding: '12px 4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger)', fontWeight: 700 }}>
            <ShieldAlert size={20} />
            <span>Librarian / Staff Authorization Required</span>
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '14px' }}>
            Students and faculty cannot open librarian administration pages. Your current account role is{' '}
            <strong>{user.role}</strong>. Sign in with a Librarian / Staff account (<code>staff@kairo.demo</code>) to access this portal.
          </p>
          <Button
            size="sm"
            onClick={() => {
              logout();
            }}
          >
            Sign In as Librarian / Staff
          </Button>
        </div>
      </Card>
    );
  }

  return <>{children}</>;
};
