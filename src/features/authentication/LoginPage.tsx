import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BookOpen, Info, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, Input } from '@/components/common';
import { DEMO_ACCOUNTS } from '@/data';
import { useAuthStore } from '@/stores/authStore';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const loginRemote = useAuthStore((s) => s.loginRemote);
  const navigate = useNavigate();
  const [authError, setAuthError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: DEMO_ACCOUNTS[0].email,
      password: DEMO_ACCOUNTS[0].password,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setAuthError('');
    const result = await loginRemote(values.email, values.password);
    if (result.ok) {
      navigate('/dashboard', { replace: true });
    } else {
      setAuthError(result.error ?? 'Sign-in failed');
    }
  };

  const fillAndSignIn = async (email: string, password: string) => {
    setAuthError('');
    setValue('email', email);
    setValue('password', password);
    const result = await loginRemote(email, password);
    if (result.ok) {
      navigate('/dashboard', { replace: true });
    } else {
      setAuthError(result.error ?? 'Sign-in failed');
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '24px',
        background: 'var(--bg)',
      }}
    >
      <div style={{ width: '100%', maxWidth: '500px' }}>
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '14px',
              background: 'var(--navy-deep)',
              border: '2px solid var(--primary)',
              display: 'inline-grid',
              placeItems: 'center',
              color: '#fff',
              marginBottom: '12px',
            }}
          >
            <BookOpen size={26} />
          </div>
          <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 800, letterSpacing: '-0.02em' }}>
            KAIRO
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', fontWeight: 600, color: 'var(--primary)' }}>
            Discover. Locate. Print. Reserve. Learn.
          </p>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '13px' }}>
            Central Library · Prasad V. Potluri Siddhartha Institute of Technology (PVPSIT)
          </p>
        </div>

        <Card title="Sign in to Kairo" subtitle="Simulated campus authentication for demonstration">
          <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'grid', gap: '12px', marginBottom: '18px' }}>
            <Input
              id="kairo-email"
              label="Campus Email"
              type="email"
              placeholder="student@kairo.demo"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              id="kairo-password"
              label="Password"
              type="password"
              placeholder="Enter password"
              error={errors.password?.message}
              {...register('password')}
            />

            {authError && (
              <div
                role="alert"
                style={{
                  fontSize: '13px',
                  color: 'var(--danger)',
                  background: 'var(--danger-soft)',
                  padding: '8px 10px',
                  borderRadius: '8px',
                }}
              >
                {authError}
              </div>
            )}

            <Button type="submit" size="lg">
              Sign In
            </Button>
          </form>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: '14px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 700,
                color: 'var(--text-subtle)',
                marginBottom: '10px',
                textTransform: 'uppercase',
              }}
            >
              <ShieldCheck size={14} /> Demo Accounts (Click to Sign In)
            </div>
            <div style={{ display: 'grid', gap: '8px' }}>
              {DEMO_ACCOUNTS.map((demo) => {
                const roleSummary =
                  demo.user.role === 'staff'
                    ? 'Librarian Command Center · All Students & OTP Desk'
                    : demo.user.role === 'faculty'
                      ? 'Faculty Portal · Research Papers, Visual Studio & Own Loans'
                      : 'Student Portal · Personal Loans, Bookings & Own E-Print';
                return (
                  <button
                    key={demo.email}
                    type="button"
                    onClick={() => fillAndSignIn(demo.email, demo.password)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid var(--border)',
                      background: 'var(--surface-muted)',
                      color: 'var(--text)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13.5px' }}>{demo.label}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        <code>{demo.email}</code> / <code>{demo.password}</code> · {demo.user.memberCode}
                      </div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-subtle)', marginTop: '2px' }}>
                        {roleSummary}
                      </div>
                    </div>
                    <Badge tone={demo.user.role === 'staff' ? 'primary' : demo.user.role === 'faculty' ? 'success' : 'info'}>
                      {demo.user.role === 'staff' ? 'Librarian' : demo.user.role}
                    </Badge>
                  </button>
                );
              })}
            </div>
            <div
              style={{
                marginTop: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11.5px',
                color: 'var(--text-subtle)',
              }}
            >
              <Info size={13} />
              <span>Demo note: Client-side login & route guards are simulated for prototype evaluation.</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
