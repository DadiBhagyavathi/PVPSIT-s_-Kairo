import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, CheckCheck, Info, Search, Trash2 } from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { CAMPUS_MEMBERS } from '@/data';
import { useAuth } from '@/features/authentication';
import { apiPost, isRemoteReady, kairoDataStore, localDataStore } from '@/services/dataStore';
import { NotificationCategory, NotificationItem } from '@/types';
import { formatDateTime, formatIstClock } from '@/utils/date';
import { generateDueReminders, generateQuickReminderByIdentifier } from './reminderEngine';

const ALL_CATEGORIES: NotificationCategory[] = [
  'due',
  'overdue',
  'exam-alert',
  'question-paper',
  'document',
  'announcement',
  'eprint',
  'booking',
  'availability',
];

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | NotificationCategory>('all');
  const [query, setQuery] = useState('');
  const [quickId, setQuickId] = useState(user?.memberCode ?? '22501A0542');
  const [sendingQuick, setSendingQuick] = useState(false);
  const [istClock, setIstClock] = useState(() => formatIstClock());

  useEffect(() => {
    const timer = window.setInterval(() => setIstClock(formatIstClock()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    kairoDataStore.operations.getNotifications().then(setItems);
  }, []);

  const visibleItems = useMemo(
    () =>
      items.filter(
        (item) => !user || user.role === 'staff' || item.userId === user.id || item.userId === 'ALL'
      ),
    [items, user]
  );

  const unreadCount = useMemo(() => visibleItems.filter((n) => !n.readAt).length, [visibleItems]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleItems.filter((item) => {
      if (filter === 'unread' && item.readAt) return false;
      if (filter !== 'all' && filter !== 'unread' && item.category !== filter) return false;
      if (!q) return true;
      return `${item.title} ${item.message} ${item.category}`.toLowerCase().includes(q);
    });
  }, [visibleItems, filter, query]);

  const markRead = async (id: string) => {
    const now = new Date().toISOString();
    const next = items.map((n) => (n.id === id ? { ...n, readAt: now } : n));
    setItems(next);
    await kairoDataStore.operations.saveNotifications(next);
  };

  const markAllRead = async () => {
    const now = new Date().toISOString();
    const next = items.map((n) =>
      !user || user.role === 'staff' || n.userId === user.id || n.userId === 'ALL'
        ? { ...n, readAt: n.readAt ?? now }
        : n
    );
    setItems(next);
    await kairoDataStore.operations.saveNotifications(next);
    notify('All visible notifications marked as read.', 'success');
  };

  const clearRead = async () => {
    const next = items.filter((n) => {
      const isMine = !user || user.role === 'staff' || n.userId === user.id || n.userId === 'ALL';
      return !(isMine && n.readAt);
    });
    setItems(next);
    await kairoDataStore.operations.saveNotifications(next);
    notify('Cleared read notifications.', 'info');
  };

  const runRemindersNow = async () => {
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ createdCount: number; notifications: NotificationItem[] }>('/api/reminders/run');
        setItems(res.notifications);
        await localDataStore.operations.saveNotifications(res.notifications);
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

    const [loans, books, copies, latest] = await Promise.all([
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getCopies(),
      kairoDataStore.operations.getNotifications(),
    ]);
    const { nextNotifications, createdCount } = generateDueReminders(loans, books, latest, new Date(), {
      copies,
      members: CAMPUS_MEMBERS,
    });
    setItems(nextNotifications);
    await kairoDataStore.operations.saveNotifications(nextNotifications);
    if (createdCount > 0) {
      notify(`Generated ${createdCount} new due/overdue reminder(s) (IST).`, 'success');
    } else {
      notify('No new reminders — duplicates and returned loans were skipped.', 'info');
    }
  };

  const sendQuickReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    const isStaff = user?.role === 'staff';
    const id = isStaff ? quickId.trim() : (user?.memberCode || user?.id || '').trim();
    if (!id) {
      notify('Enter a Student Registration No, Loan ID, or Book Copy ID.', 'warning');
      return;
    }
    setSendingQuick(true);
    try {
      if (await isRemoteReady()) {
        const res = await apiPost<{ createdCount: number; notifications: NotificationItem[] }>(
          '/api/reminders/quick',
          { identifier: id }
        );
        setItems(res.notifications);
        await localDataStore.operations.saveNotifications(res.notifications);
        notify(`Sent ${res.createdCount} quick due-book reminder(s) for "${id}".`, 'success');
        return;
      }
    } catch (err) {
      if (err instanceof Error && /No active or overdue/i.test(err.message)) {
        notify(err.message, 'warning');
        setSendingQuick(false);
        return;
      }
    } finally {
      setSendingQuick(false);
    }

    const [loans, books, copies, latest] = await Promise.all([
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getCopies(),
      kairoDataStore.operations.getNotifications(),
    ]);
    const { nextNotifications, createdCount } = generateQuickReminderByIdentifier({
      identifier: id,
      loans,
      books,
      copies,
      members: CAMPUS_MEMBERS,
      existing: latest,
    });
    if (createdCount === 0) {
      notify(`No active or overdue loans found for "${id}".`, 'warning');
      return;
    }
    setItems(nextNotifications);
    await kairoDataStore.operations.saveNotifications(nextNotifications);
    notify(`Sent ${createdCount} quick due-book reminder(s) for "${id}".`, 'success');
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
          Current IST: <strong>{istClock.dateLabel} · {istClock.timeLabel}</strong> — Due-today &amp; overdue reminders run at 07:00 AM Asia/Kolkata while the app is open in your browser (or on-demand via &quot;Run reminders now&quot;).
        </span>
      </div>

      {user?.role === 'staff' ? (
        <Card
          title="Librarian Quick Reminder Dispatch (All Students & Faculty)"
          subtitle="Enter any student's Registration No (e.g. 22501A0542, 22501A4218), Loan ID, or Copy Barcode to send an instant due alert"
          style={{ marginBottom: '16px' }}
        >
          <form onSubmit={sendQuickReminder} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '10px' }}>
            <input
              className="kairo-input"
              style={{ flex: '1 1 260px' }}
              placeholder="Reg No (22501A0542), Loan ID (LN-501), or Copy Barcode"
              value={quickId}
              onChange={(e) => setQuickId(e.target.value)}
            />
            <Button type="submit" variant="primary" disabled={sendingQuick}>
              <BellRing size={15} />
              <span>{sendingQuick ? 'Sending…' : 'Send Student Reminder'}</span>
            </Button>
          </form>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {CAMPUS_MEMBERS.filter((m) => m.role !== 'staff').map((m) => (
              <Button key={m.id} size="sm" variant="secondary" onClick={() => setQuickId(m.memberCode)}>
                {m.name} ({m.memberCode})
              </Button>
            ))}
          </div>
        </Card>
      ) : (
        <Card
          title="My Quick Due-Book Reminder"
          subtitle={`Personal check for your registered ID: ${user?.memberCode ?? user?.id}`}
          style={{ marginBottom: '16px' }}
        >
          <form onSubmit={sendQuickReminder} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>
              Check your active loans and generate an instant IST due-date alert for <strong>{user?.name}</strong> (<code>{user?.memberCode}</code>).
            </span>
            <Button type="submit" variant="primary" disabled={sendingQuick}>
              <BellRing size={15} />
              <span>{sendingQuick ? 'Checking…' : 'Send My Due Reminder'}</span>
            </Button>
          </form>
        </Card>
      )}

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
