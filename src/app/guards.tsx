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
  const { user, loginAsRole } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!roles.includes(user.role)) {
    return (
      <Card>
        <div style={{ display: 'grid', gap: '12px', justifyItems: 'start', padding: '12px 4px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger)', fontWeight: 700 }}>
            <ShieldAlert size={20} />
            <span>Staff Authorization Required</span>
          </div>
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '14px' }}>
            Students cannot open staff administration pages. Your current account role is{' '}
            <strong>{user.role}</strong>. Sign in as <code>staff@kairo.demo</code> to access the Staff Portal.
          </p>
          <Button size="sm" onClick={() => loginAsRole('staff')}>
            Switch to Staff Demo (staff@kairo.demo)
          </Button>
        </div>
      </Card>
    );
  }

  return <>{children}</>;
};
