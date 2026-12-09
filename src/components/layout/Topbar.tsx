import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Database, LogOut, Moon, Search, Sun } from 'lucide-react';
import { Badge, Button } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { getActiveDatabaseLabel } from '@/services/dataStore';
import { useThemeStore } from '@/stores/themeStore';
import { UserRole } from '@/types';

interface TopbarProps {
  unreadCount: number;
}

export const Topbar: React.FC<TopbarProps> = ({ unreadCount }) => {
  const { user, loginAsRole, logout } = useAuth();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState('');
  const [dbLabel, setDbLabel] = useState<'MongoDB Atlas' | 'Local Storage'>('Local Storage');

  useEffect(() => {
    getActiveDatabaseLabel().then(setDbLabel);
  }, []);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    navigate(q ? `/discover?q=${encodeURIComponent(q)}` : '/discover');
  };

  return (
    <header className="kairo-topbar">
      <form
        onSubmit={handleQuickSearch}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flex: 1,
          maxWidth: '420px',
        }}
      >
        <div style={{ position: 'relative', flex: 1 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '11px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-subtle)',
            }}
          />
          <input
            aria-label="Quick catalog search"
            className="kairo-input"
            style={{ paddingLeft: '34px', height: '38px' }}
            placeholder="Search books, DDC, ISBN, subject, or rack..."
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
          />
        </div>
      </form>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <Badge tone={dbLabel === 'MongoDB Atlas' ? 'success' : 'neutral'} title="Active storage backend">
          <Database size={12} /> {dbLabel}
        </Badge>

        {user && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: 'var(--text-muted)' }}>
            <span>Demo:</span>
            <select
              aria-label="Switch user role"
              className="kairo-select"
              style={{ width: 'auto', height: '34px', padding: '4px 10px', fontSize: '13px' }}
              value={user.role}
              onChange={(e) => loginAsRole(e.target.value as UserRole)}
            >
              <option value="student">Student</option>
              <option value="staff">Staff</option>
            </select>
          </label>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          title="Toggle light/dark theme"
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/notifications')}
          aria-label="Open notifications"
        >
          <Bell size={17} />
          {unreadCount > 0 && <Badge tone="warning">{unreadCount}</Badge>}
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            logout();
            navigate('/login');
          }}
        >
          <LogOut size={15} />
          <span>Sign Out</span>
        </Button>
      </div>
    </header>
  );
};
