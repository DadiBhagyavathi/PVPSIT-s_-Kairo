import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Clock, Database, LogOut, Mic, MicOff, Moon, Search, Sun } from 'lucide-react';
import { Badge, Button, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { useVoiceCommands } from '@/features/voice';
import { ActiveDatabaseLabel, getActiveDatabaseLabel } from '@/services/dataStore';
import { useThemeStore } from '@/stores/themeStore';
import { UserRole } from '@/types';
import { formatIstClock } from '@/utils/date';

interface TopbarProps {
  unreadCount: number;
}

export const Topbar: React.FC<TopbarProps> = ({ unreadCount }) => {
  const { user, loginAsRole, logout } = useAuth();
  const { theme, setTheme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [quickQuery, setQuickQuery] = useState('');
  const [dbLabel, setDbLabel] = useState<ActiveDatabaseLabel>('Local Storage');
  const [istClock, setIstClock] = useState(() => formatIstClock());

  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setIstClock(formatIstClock());
    }, 1000);
    return () => window.clearInterval(clockTimer);
  }, []);

  useEffect(() => {
    let active = true;
    const refreshDb = () => {
      getActiveDatabaseLabel().then((label) => {
        if (active) setDbLabel(label);
      });
    };
    refreshDb();
    const timer = window.setInterval(refreshDb, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const {
    supported: voiceSupported,
    listening,
    interimTranscript,
    error: voiceError,
    toggleListening,
  } = useVoiceCommands({
    onCommand: (transcript, action) => {
      if (action.type === 'navigate') {
        notify(`Voice: Opening ${action.label}`, 'info');
        navigate(action.path);
      } else if (action.type === 'search') {
        setQuickQuery(action.query);
        notify(`Voice: Searching "${action.query}"`, 'info');
        navigate(`/discover?q=${encodeURIComponent(action.query)}`);
      } else if (action.type === 'locate-rack') {
        notify(`Voice: Locating ${action.rackId}`, 'info');
        navigate(`/library-twin?rack=${encodeURIComponent(action.rackId)}`);
      } else if (action.type === 'theme') {
        setTheme(action.theme);
        notify(`Voice: Switched to ${action.theme} theme`, 'info');
      } else if (action.type === 'reset-bot') {
        navigate('/book-bot?reset=1');
      } else if (action.type === 'bot-query' && transcript.trim()) {
        notify(`Voice: Asking Book Bot "${transcript}"`, 'info');
        navigate(`/book-bot?q=${encodeURIComponent(transcript)}`);
      }
    },
  });

  useEffect(() => {
    if (voiceError) {
      notify(voiceError, 'warning');
    }
  }, [voiceError, notify]);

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
          maxWidth: '440px',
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
            placeholder={
              listening
                ? interimTranscript || 'Listening... ("Open library map", "Search Algorithms")'
                : 'Search books, DDC, ISBN, subject, or rack...'
            }
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
          />
        </div>
        <Button
          type="button"
          variant={listening ? 'danger' : 'secondary'}
          size="sm"
          onClick={() => {
            if (!voiceSupported) {
              notify('Voice recognition is not supported in this browser. Try Chrome or Edge.', 'warning');
              return;
            }
            toggleListening();
          }}
          aria-label={listening ? 'Stop voice command' : 'Start voice command'}
          title={
            voiceSupported
              ? 'Voice commands: "Open library map", "Search Operating Systems", "Locate rack B1"'
              : 'Voice recognition requires Chrome or Edge'
          }
          style={{ height: '38px' }}
        >
          {listening ? <MicOff size={15} /> : <Mic size={15} />}
          {listening && <span>Listening</span>}
        </Button>
      </form>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <Badge tone="info" title="Live Indian Standard Time (Asia/Kolkata)">
          <Clock size={12} /> {istClock.dateLabel} · {istClock.timeLabel}
        </Badge>

        <Badge tone={dbLabel === 'Local Storage' ? 'neutral' : 'success'} title="Active storage backend">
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
              <option value="faculty">Faculty</option>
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
