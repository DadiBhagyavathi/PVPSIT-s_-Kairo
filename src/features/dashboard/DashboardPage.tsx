import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Bookmark,
  CalendarClock,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Card, Table, TableColumn, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import {
  apiPost,
  fetchPvpsitPortalSnapshot,
  isRemoteReady,
  kairoDataStore,
  localDataStore,
  triggerPvpsitPortalSync,
} from '@/services/dataStore';
import { generateQuickReminderByIdentifier } from '@/features/notifications/reminderEngine';
import { CAMPUS_MEMBERS } from '@/data';
import {
  AcademicDocument,
  Book,
  BookCopy,
  Booking,
  Loan,
  NotificationItem,
  PrintJob,
  PvpsitPortalData,
  ReadingListItem,
} from '@/types';
import { addDaysIso, formatDate, formatDateTime, formatIstClock, todayIso } from '@/utils/date';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [books, setBooks] = useState<Book[]>([]);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [readingList, setReadingList] = useState<ReadingListItem[]>([]);
  const [documents, setDocuments] = useState<AcademicDocument[]>([]);
  const [portalData, setPortalData] = useState<PvpsitPortalData | null>(null);
  const [syncingPortal, setSyncingPortal] = useState(false);
  const [istClock, setIstClock] = useState(() => formatIstClock());

  useEffect(() => {
    const timer = window.setInterval(() => setIstClock(formatIstClock()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    Promise.all([
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getCopies(),
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.operations.getPrintJobs(),
      kairoDataStore.operations.getBookings(),
      kairoDataStore.operations.getNotifications(),
      kairoDataStore.operations.getReadingList(),
      kairoDataStore.documents.getDocuments(),
      fetchPvpsitPortalSnapshot(),
    ]).then(([b, c, l, p, bk, n, rl, docs, portal]) => {
      setBooks(b);
      setCopies(c);
      setLoans(l);
      setJobs(p);
      setBookings(bk);
      setNotifications(n);
      setReadingList(rl);
      setDocuments(docs);
      setPortalData(portal);
    });
  }, []);

  const handleSyncPortal = async () => {
    setSyncingPortal(true);
    try {
      const fresh = await triggerPvpsitPortalSync();
      setPortalData(fresh);
      notify(
        fresh.source === 'live-portal'
          ? 'Synced latest holdings, timings, and staff from PVPSIT Central Library portal.'
          : 'Official site unreachable — refreshed cached PVPSIT baseline.',
        fresh.source === 'live-portal' ? 'success' : 'info'
      );
    } catch {
      notify('Could not reach backend portal sync API right now.', 'warning');
    } finally {
      setSyncingPortal(false);
    }
  };

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const copyMap = useMemo(() => new Map(copies.map((c) => [c.id, c])), [copies]);

  const activeLoans = useMemo(
    () =>
      loans.filter((l) => {
        if (l.status === 'returned') return false;
        if (user?.role === 'staff') return true;
        return l.userId === user?.id;
      }),
    [loans, user]
  );

  const urgentDueLoans = useMemo(() => {
    const soonCutoff = addDaysIso(3);
    return activeLoans.filter((l) => l.status === 'overdue' || (l.dueDate && l.dueDate <= soonCutoff));
  }, [activeLoans]);

  const sendQuickSelfReminder = async (identifier: string) => {
    try {
      if (await isRemoteReady()) {
        const res = await apiPost<{ createdCount: number; notifications: NotificationItem[] }>(
          '/api/reminders/quick',
          { identifier }
        );
        setNotifications(res.notifications);
        await localDataStore.operations.saveNotifications(res.notifications);
        notify(`Quick due reminder sent for ${identifier} (Reg: ${user?.memberCode ?? user?.id}).`, 'success');
        return;
      }
    } catch {
      // Fallback below
    }

    const { nextNotifications, createdCount } = generateQuickReminderByIdentifier({
      identifier,
      loans,
      books,
      copies,
      members: CAMPUS_MEMBERS,
      existing: notifications,
    });
    if (createdCount > 0) {
      setNotifications(nextNotifications);
      await kairoDataStore.operations.saveNotifications(nextNotifications);
      notify(`Quick due reminder sent for ${identifier}.`, 'success');
    }
  };

  const awaitingOtpCount = jobs.filter((j) => j.status === 'awaiting-otp' && (user?.role === 'staff' || j.userId === user?.id)).length;
  const activeBookingCount = bookings.filter((b) => (b.status === 'confirmed' || b.status === 'checked-in') && (user?.role === 'staff' || b.userId === user?.id)).length;
  const unreadNotifCount = notifications.filter((n) => !n.readAt).length;
  const savedBooksCount = readingList.filter((r) => !user || r.userId === user.id).length;

  const handleReturnLoan = async (loan: Loan) => {
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ loan: Loan; copy: BookCopy | null; availabilityNotif?: NotificationItem | null }>(
          `/api/loans/${loan.id}/return`
        );
        const nextLoans = loans.map((l) => (l.id === loan.id ? res.loan : l));
        const nextCopies = res.copy
          ? copies.map((c) => (c.id === res.copy!.id ? res.copy! : c))
          : copies;
        setLoans(nextLoans);
        setCopies(nextCopies);
        await localDataStore.catalog.saveLoans(nextLoans);
        await localDataStore.catalog.saveCopies(nextCopies);
        const book = bookMap.get(loan.bookId);
        notify(`Returned "${book?.title ?? loan.bookId}".`, 'success');
        return;
      } catch {
        // Fallback below
      }
    }

    const nextLoans = loans.map((l) =>
      l.id === loan.id ? { ...l, status: 'returned' as const, returnDate: todayIso() } : l
    );
    const nextCopies = copies.map((c) =>
      c.id === loan.bookCopyId ? { ...c, status: 'available' as const } : c
    );
    setLoans(nextLoans);
    setCopies(nextCopies);
    await kairoDataStore.catalog.saveLoans(nextLoans);
    await kairoDataStore.catalog.saveCopies(nextCopies);
    const book = bookMap.get(loan.bookId);
    notify(`Returned "${book?.title ?? loan.bookId}".`, 'success');
  };

  const handleRenewLoan = async (loan: Loan) => {
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ loan: Loan }>(`/api/loans/${loan.id}/renew`);
        const nextLoans = loans.map((l) => (l.id === loan.id ? res.loan : l));
        setLoans(nextLoans);
        await localDataStore.catalog.saveLoans(nextLoans);
        notify(`Extended due date to ${formatDate(res.loan.dueDate)}.`, 'info');
        return;
      } catch {
        // Fallback below
      }
    }

    const nextDue = addDaysIso(7, new Date(loan.dueDate || todayIso()));
    const nextLoans = loans.map((l) =>
      l.id === loan.id ? { ...l, dueDate: nextDue, status: 'active' as const } : l
    );
    setLoans(nextLoans);
    await kairoDataStore.catalog.saveLoans(nextLoans);
    notify(`Extended due date to ${formatDate(nextDue)}.`, 'info');
  };

  const loanColumns: TableColumn<Loan>[] = [
    {
      key: 'title',
      header: 'Book Title',
      sortValue: (l) => bookMap.get(l.bookId)?.title ?? l.bookId,
      render: (loan) => {
        const book = bookMap.get(loan.bookId);
        return (
          <div>
            <div style={{ fontWeight: 600 }}>{book?.title ?? loan.bookId}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {loan.userName} · {book?.rackId} Shelf {book?.shelf}
            </div>
          </div>
        );
      },
    },
    {
      key: 'due',
      header: 'Due Date',
      sortValue: (l) => l.dueDate,
      render: (loan) => <span>{formatDate(loan.dueDate)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (l) => l.status,
      render: (loan) => (
        <Badge tone={loan.status === 'overdue' ? 'danger' : 'primary'}>{loan.status}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (loan) => (
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button size="sm" variant="secondary" onClick={() => handleRenewLoan(loan)}>
            <RotateCcw size={13} /> Renew +7d
          </Button>
          <Button size="sm" variant="primary" onClick={() => handleReturnLoan(loan)}>
            Return
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Welcome back, {user?.name ?? 'Reader'}</h1>
          <p className="kairo-page-subtitle">
            {user?.branch} · Semester {user?.semester} · ID {user?.memberCode} · Discover. Locate. Print. Reserve. Learn.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={() => navigate('/discover')}>
            <Search size={15} /> Search Books
          </Button>
          <Button variant="secondary" onClick={() => navigate('/eprint')}>
            <Printer size={15} /> E-Print
          </Button>
          <Button onClick={() => navigate('/library-twin')}>
            <MapPin size={15} /> Twin Map
          </Button>
        </div>
      </div>

      {urgentDueLoans.length > 0 && (
        <Card
          title="Quick Due-Book Return Reminders"
          subtitle={`Registered ID: ${user?.memberCode ?? user?.id} · Live IST: ${istClock.dateLabel}, ${istClock.timeLabel}`}
          style={{ marginBottom: '20px', borderColor: 'var(--warning)' }}
          action={
            <Button
              size="sm"
              variant="primary"
              onClick={() => sendQuickSelfReminder(user?.memberCode || user?.id || '')}
            >
              <Bell size={14} /> Send All Due Alerts
            </Button>
          }
        >
          <div style={{ display: 'grid', gap: '8px' }}>
            {urgentDueLoans.map((loan) => {
              const book = bookMap.get(loan.bookId);
              const copy = copyMap.get(loan.bookCopyId);
              const isOverdue = loan.status === 'overdue' || loan.dueDate < todayIso();
              return (
                <div
                  key={loan.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: isOverdue ? 'var(--danger-soft)' : 'var(--warning-soft)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '14px' }}>
                      {book?.title ?? loan.bookId}
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                      Reg No: <strong>{user?.memberCode ?? loan.userId}</strong> · Loan ID:{' '}
                      <strong>{loan.id}</strong> · Book ID:{' '}
                      <strong>{copy?.barcode ?? loan.bookCopyId}</strong> · Due:{' '}
                      <strong>{formatDate(loan.dueDate)}</strong>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <Badge tone={isOverdue ? 'danger' : 'warning'}>
                      {isOverdue ? 'Overdue' : 'Due Soon'}
                    </Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => sendQuickSelfReminder(loan.id)}
                    >
                      <Bell size={13} /> Remind Now
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => handleRenewLoan(loan)}>
                      <RotateCcw size={13} /> Renew +7d
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <div className="kairo-grid kairo-grid-4" style={{ marginBottom: '20px' }}>
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Borrowed Books</span>
            <BookOpen size={18} color="var(--primary)" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{activeLoans.length}</div>
          <div style={{ fontSize: '12px', color: 'var(--danger)' }}>
            {activeLoans.filter((l) => l.status === 'overdue').length} overdue
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Saved &amp; E-Print</span>
            <Bookmark size={18} color="var(--success)" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{savedBooksCount}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
            {awaitingOtpCount} print job(s) awaiting OTP
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Seat Bookings</span>
            <CalendarClock size={18} color="var(--info)" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{activeBookingCount}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Upcoming seat reservations</div>
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Unread Alerts</span>
            <Bell size={18} color="var(--warning)" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{unreadNotifCount}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Due, E-Print &amp; Repository</div>
        </Card>
      </div>

      <div style={{ display: 'grid', gap: '20px' }}>
        <Card
          title="Borrowed Books & Due Dates"
          subtitle="Renew due dates or return checked-out copies"
          action={
            <Button size="sm" variant="ghost" onClick={() => navigate('/recommendations')}>
              <Sparkles size={14} /> Recommendations
            </Button>
          }
        >
          <Table
            columns={loanColumns}
            data={activeLoans}
            rowKey={(l) => l.id}
            emptyMessage="You have no active book loans."
          />
        </Card>

        <Card
          title="Latest Academic Repository Uploads"
          subtitle="Recent question papers, study materials, and notices"
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate('/academic-documents')}>
              <FileText size={14} /> Open Repository
            </Button>
          }
        >
          <div className="kairo-grid kairo-grid-3">
            {documents.slice(0, 3).map((doc) => (
              <div
                key={doc.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border)',
                  display: 'grid',
                  gap: '6px',
                }}
              >
                <Badge tone="info">{doc.documentType}</Badge>
                <div style={{ fontWeight: 600, fontSize: '14px' }}>{doc.title}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {doc.branch} · Sem {doc.semester} · {doc.uploadedAt}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="PVPSIT Central Library — Official Portal Live Data"
          subtitle={
            portalData
              ? `${portalData.institution} · ${portalData.lms}`
              : 'Connects to official PVPSIT Central Library portal when API is running'
          }
          action={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" onClick={() => navigate('/pvpsit-portal')}>
                <Globe size={14} /> Full Portal, Staff &amp; Gallery
              </Button>
              <Button size="sm" variant="secondary" onClick={handleSyncPortal} disabled={syncingPortal}>
                <RefreshCw size={14} /> {syncingPortal ? 'Syncing...' : 'Sync Portal'}
              </Button>
              {portalData && (
                <a
                  href={portalData.portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="kairo-btn kairo-btn-ghost kairo-btn-sm"
                >
                  <ExternalLink size={14} /> Official Site
                </a>
              )}
            </div>
          }
        >
          {portalData ? (
            <div style={{ display: 'grid', gap: '16px' }}>
              <div className="kairo-grid kairo-grid-4">
                {portalData.holdings.slice(0, 8).map((item) => (
                  <div
                    key={item.label}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--surface-muted)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{item.label}</div>
                    <div style={{ fontSize: '19px', fontWeight: 800, marginTop: '2px', color: 'var(--primary)' }}>
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="kairo-grid kairo-grid-2">
                <div style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13.5px', marginBottom: '8px' }}>
                    <Clock size={15} color="var(--primary)" /> Official Library Timings
                  </div>
                  <div style={{ display: 'grid', gap: '4px', fontSize: '13px' }}>
                    {portalData.timings.map((t) => (
                      <div key={t.label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-muted)' }}>{t.label}</span>
                        <strong>{t.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13.5px', marginBottom: '8px' }}>
                    <Globe size={15} color="var(--accent)" /> Online e-Resources
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                    {portalData.eResources.map((er) => (
                      <Badge key={er} tone="info">
                        {er}
                      </Badge>
                    ))}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-subtle)' }}>
                    {portalData.classification} · Synced {formatDateTime(portalData.syncedAt)}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: '13.5px', color: 'var(--text-muted)' }}>
              Click &quot;Sync Portal&quot; to pull live holdings, timings, e-resources, and staff from pvpsiddhartha.ac.in.
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
