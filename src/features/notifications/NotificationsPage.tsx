import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, CheckCheck, Info, Search, Trash2 } from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { apiPost, isRemoteReady, kairoDataStore } from '@/services/dataStore';
import { NotificationCategory, NotificationItem } from '@/types';
import { formatDateTime } from '@/utils/date';
import { generateDueReminders } from './reminderEngine';

const ALL_CATEGORIES: NotificationCategory[] = [
  'due',
  'overdue',
  'question-paper',
  'document',
  'announcement',
  'eprint',
  'booking',
  'availability',
];

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { notify } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | NotificationCategory>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    kairoDataStore.operations.getNotifications().then(setItems);
  }, []);

  const unreadCount = useMemo(() => items.filter((n) => !n.readAt).length, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'unread' && item.readAt) return false;
      if (filter !== 'all' && filter !== 'unread' && item.category !== filter) return false;
      if (!q) return true;
      return `${item.title} ${item.message} ${item.category}`.toLowerCase().includes(q);
    });
  }, [items, filter, query]);

  const markRead = async (id: string) => {
    const now = new Date().toISOString();
    const next = items.map((n) => (n.id === id ? { ...n, readAt: now } : n));
    setItems(next);
    await kairoDataStore.operations.saveNotifications(next);
  };

  const markAllRead = async () => {
    const now = new Date().toISOString();
    const next = items.map((n) => ({ ...n, readAt: n.readAt ?? now }));
    setItems(next);
    await kairoDataStore.operations.saveNotifications(next);
    notify('All notifications marked as read.', 'success');
  };

  const clearRead = async () => {
    const next = items.filter((n) => !n.readAt);
    setItems(next);
    await kairoDataStore.operations.saveNotifications(next);
    notify('Cleared read notifications.', 'info');
  };

  const runRemindersNow = async () => {
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ createdCount: number; notifications: NotificationItem[] }>('/api/reminders/run');
        setItems(res.notifications);
        await kairoDataStore.operations.saveNotifications(res.notifications);
        if (res.createdCount > 0) {
          notify(`Generated ${res.createdCount} new due/overdue reminder(s) (IST).`, 'success');
        } else {
          notify('No new reminders — duplicates and returned loans were skipped.', 'info');
        }
        return;
      } catch {
        // Fallback below
      }
    }

    const [loans, books, latest] = await Promise.all([
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.operations.getNotifications(),
    ]);
    const { nextNotifications, createdCount } = generateDueReminders(loans, books, latest);
    setItems(nextNotifications);
    await kairoDataStore.operations.saveNotifications(nextNotifications);
    if (createdCount > 0) {
      notify(`Generated ${createdCount} new due/overdue reminder(s) (IST).`, 'success');
    } else {
      notify('No new reminders — duplicates and returned loans were skipped.', 'info');
    }
  };

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Notifications Center</h1>
          <p className="kairo-page-subtitle">
            {unreadCount} unread · Due reminders, overdue alerts, E-Print updates, announcements, and availability notices.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button variant="primary" size="sm" onClick={runRemindersNow}>
            <BellRing size={15} /> Run reminders now
          </Button>
          <Button variant="secondary" size="sm" onClick={markAllRead}>
            <CheckCheck size={15} /> Mark All Read
          </Button>
          <Button variant="ghost" size="sm" onClick={clearRead}>
            <Trash2 size={15} /> Clear Read
          </Button>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 14px',
          borderRadius: '10px',
          background: 'var(--info-soft)',
          color: 'var(--info)',
          fontSize: '12.5px',
          marginBottom: '16px',
        }}
      >
        <Info size={15} />
        <span>
          Due-today &amp; overdue reminders run at 07:00 AM Asia/Kolkata while the app is open in your browser (or on-demand via &quot;Run reminders now&quot;).
        </span>
      </div>

      <Card style={{ marginBottom: '16px' }}>
        <div style={{ display: 'grid', gap: '12px' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-subtle)' }}
            />
            <input
              className="kairo-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search notifications by title or message..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {(['all', 'unread', ...ALL_CATEGORIES] as const).map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={filter === cat ? 'primary' : 'secondary'}
                onClick={() => setFilter(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      <div style={{ display: 'grid', gap: '10px' }}>
        {filtered.length === 0 ? (
          <Card>
            <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
              No notifications match your current filter.
            </div>
          </Card>
        ) : (
          filtered.map((item) => {
            const isUnread = !item.readAt;
            return (
              <Card
                key={item.id}
                style={{
                  borderLeft: isUnread ? '4px solid var(--primary)' : '1px solid var(--border)',
                  background: isUnread ? 'var(--surface-muted)' : 'var(--surface)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ display: 'grid', gap: '4px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <Bell size={15} color={isUnread ? 'var(--primary)' : 'var(--text-subtle)'} />
                      <strong style={{ fontSize: '15px' }}>{item.title}</strong>
                      <Badge tone={isUnread ? 'primary' : 'neutral'}>{item.category}</Badge>
                      {!isUnread && <Badge tone="success">Read</Badge>}
                    </div>
                    <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)' }}>{item.message}</p>
                    <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                      {formatDateTime(item.createdAt)}
                      {item.readAt ? ` · Read ${formatDateTime(item.readAt)}` : ''}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '8px' }}>
                    {item.actionPath && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          markRead(item.id);
                          navigate(item.actionPath!);
                        }}
                      >
                        Open
                      </Button>
                    )}
                    {isUnread && (
                      <Button size="sm" variant="ghost" onClick={() => markRead(item.id)}>
                        Mark Read
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};
