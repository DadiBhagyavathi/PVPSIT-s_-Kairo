import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Bookmark,
  CalendarClock,
  Clock,
  ExternalLink,
  FileText,
  FlaskConical,
  Globe,
  MapPin,
  Network,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, Table, TableColumn, useToast } from '@/components/common';
import { CAMPUS_MEMBERS } from '@/data';
import { useAuth } from '@/features/authentication';
import { generateQuickReminderByIdentifier } from '@/features/notifications/reminderEngine';
import {
  apiGetJson,
  apiPost,
  fetchPvpsitPortalSnapshot,
  isRemoteReady,
  kairoDataStore,
  localDataStore,
  triggerPvpsitPortalSync,
} from '@/services/dataStore';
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
  User,
} from '@/types';
import { addDaysIso, formatDate, formatDateTime, formatIstClock, todayIso } from '@/utils/date';

type CampusMemberSummary = Pick<User, 'id' | 'name' | 'branch' | 'role' | 'memberCode'>;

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
  const [members, setMembers] = useState<CampusMemberSummary[]>(CAMPUS_MEMBERS);
  const [portalData, setPortalData] = useState<PvpsitPortalData | null>(null);
  const [syncingPortal, setSyncingPortal] = useState(false);
  const [istClock, setIstClock] = useState(() => formatIstClock());
  const [memberQuery, setMemberQuery] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const isLibrarian = user?.role === 'staff';
  const isFaculty = user?.role === 'faculty';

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

    if (isLibrarian) {
      isRemoteReady().then((ready) => {
        if (!ready) return;
        apiGetJson<User[]>('/api/users')
          .then((list) => {
            if (list.length > 0) setMembers(list);
          })
          .catch(() => {});
      });
    }
  }, [isLibrarian]);

  const handleSyncPortal = async () => {
    setSyncingPortal(true);
    try {
      const fresh = await triggerPvpsitPortalSync();
      setPortalData(fresh);
      notify('Synced latest holdings, timings, and staff from PVPSIT Central Library portal.', 'success');
    } catch {
      notify('Could not reach official PVPSIT portal right now.', 'warning');
    } finally {
      setSyncingPortal(false);
    }
  };

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const copyMap = useMemo(() => new Map(copies.map((c) => [c.id, c])), [copies]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // Strict privacy isolation: students & faculty only see their own records; librarian sees all campus records
  const activeLoans = useMemo(
    () =>
      loans.filter((l) => {
        if (l.status === 'returned') return false;
        if (isLibrarian) return true;
        return l.userId === user?.id;
      }),
    [loans, user, isLibrarian]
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
        notify(`Quick due reminder sent for ${identifier}.`, 'success');
        return;
      }
    } catch (err) {
      if (err instanceof Error && /No active or overdue/i.test(err.message)) {
        notify(err.message, 'info');
        return;
      }
    }

    const { nextNotifications, createdCount } = generateQuickReminderByIdentifier({
      identifier,
      loans,
      books,
      copies,
      members,
      existing: notifications,
    });
    if (createdCount > 0) {
      setNotifications(nextNotifications);
      await kairoDataStore.operations.saveNotifications(nextNotifications);
      notify(`Quick due reminder sent for ${identifier}.`, 'success');
    } else {
      notify(`No active loans found for ${identifier}.`, 'info');
    }
  };

  const myJobs = useMemo(
    () => (isLibrarian ? jobs : jobs.filter((j) => j.userId === user?.id)),
    [jobs, user, isLibrarian]
  );

  const myBookings = useMemo(
    () => (isLibrarian ? bookings : bookings.filter((b) => b.userId === user?.id)),
    [bookings, user, isLibrarian]
  );

  const visibleNotifications = useMemo(
    () =>
      notifications.filter(
        (n) => isLibrarian || n.userId === user?.id || n.userId === 'ALL'
      ),
    [notifications, user, isLibrarian]
  );

  const visibleDocuments = useMemo(
    () =>
      documents.filter((d) => isLibrarian || isFaculty || d.accessLevel !== 'faculty'),
    [documents, isLibrarian, isFaculty]
  );

  const awaitingOtpJobs = myJobs.filter((j) => j.status === 'awaiting-otp');
  const activeBookings = myBookings.filter((b) => b.status === 'confirmed' || b.status === 'checked-in');
  const unreadNotifCount = visibleNotifications.filter((n) => !n.readAt).length;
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
      header: isLibrarian ? 'Book & Borrower' : 'Book Title & Location',
      sortValue: (l) => bookMap.get(l.bookId)?.title ?? l.bookId,
      render: (loan) => {
        const book = bookMap.get(loan.bookId);
        const copy = copyMap.get(loan.bookCopyId);
        const borrower = memberMap.get(loan.userId);
        return (
          <div>
            <div style={{ fontWeight: 600 }}>{book?.title ?? loan.bookId}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              {isLibrarian ? (
                <>
                  <strong>{loan.userName}</strong> ({borrower?.memberCode ?? loan.userId}) · Copy{' '}
                  <code>{copy?.barcode ?? loan.bookCopyId}</code>
                </>
              ) : (
                <>
                  Loan <code>{loan.id}</code> · Copy <code>{copy?.barcode ?? loan.bookCopyId}</code> ·{' '}
                  {book?.rackId} Shelf {book?.shelf}
                </>
              )}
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
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {isLibrarian && (
            <Button size="sm" variant="secondary" onClick={() => sendQuickSelfReminder(loan.id)}>
              <Bell size={13} /> Remind
            </Button>
          )}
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

  // =========================================================================
  // LIBRARIAN / STAFF COMMAND CENTER VIEW (All Students, OTPs, Seats, Catalog)
  // =========================================================================
  if (isLibrarian) {
    const patronMembers = members.filter((m) => m.role !== 'staff');
    const q = memberQuery.trim().toLowerCase();
    const filteredMembers = patronMembers.filter((m) => {
      const mLoans = activeLoans.filter((l) => l.userId === m.id);
      const mOverdue = mLoans.filter((l) => l.status === 'overdue' || l.dueDate < todayIso());
      if (overdueOnly && mOverdue.length === 0) return false;
      if (!q) return true;
      return `${m.name} ${m.memberCode} ${m.branch} ${m.role}`.toLowerCase().includes(q);
    });

    const filteredCampusLoans = overdueOnly
      ? activeLoans.filter((l) => l.status === 'overdue' || l.dueDate < todayIso())
      : activeLoans;

    const availableCopiesCount = copies.filter((c) => c.status === 'available').length;
    const overdueCount = activeLoans.filter((l) => l.status === 'overdue' || l.dueDate < todayIso()).length;

    return (
      <div>
        <div className="kairo-page-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 className="kairo-page-title">Librarian Command Center</h1>
              <Badge tone="primary">All-Campus Oversight</Badge>
            </div>
            <p className="kairo-page-subtitle">
              Signed in as <strong>{user?.name}</strong> ({user?.memberCode}) · Monitor every student&apos;s loans, overdue reminders, seat occupancy &amp; E-Print OTPs · IST: {istClock.dateLabel} {istClock.timeLabel}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button onClick={() => navigate('/staff-management')}>
              <Users size={15} /> Staff &amp; Analytics
            </Button>
            <Button variant="secondary" onClick={() => navigate('/notifications')}>
              <Bell size={15} /> Send Student Reminder
            </Button>
            <Button variant="secondary" onClick={() => navigate('/library-twin')}>
              <MapPin size={15} /> Twin Map
            </Button>
          </div>
        </div>

        <div className="kairo-grid kairo-grid-4" style={{ marginBottom: '20px' }}>
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Library Inventory</span>
              <BookOpen size={18} color="var(--primary)" />
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{copies.length}</div>
            <div style={{ fontSize: '12px', color: 'var(--success)' }}>
              {availableCopiesCount} available across {books.length} titles
            </div>
          </Card>

          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Campus Active Loans</span>
              <AlertTriangle size={18} color="var(--danger)" />
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{activeLoans.length}</div>
            <div style={{ fontSize: '12px', color: 'var(--danger)' }}>
              {overdueCount} overdue across students &amp; faculty
            </div>
          </Card>

          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>E-Print OTP Queue</span>
              <Printer size={18} color="var(--info)" />
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{awaitingOtpJobs.length}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
              {jobs.length} total campus print orders
            </div>
          </Card>

          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>Campus Seats &amp; Alerts</span>
              <CalendarClock size={18} color="var(--warning)" />
            </div>
            <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{activeBookings.length}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
              {unreadNotifCount} unread campus alerts
            </div>
          </Card>
        </div>

        <div style={{ display: 'grid', gap: '20px' }}>
          <Card
            title="Student & Faculty Circulation Oversight"
            subtitle="Inspect any member's borrowed books, overdue count, seat bookings, and send instant due alerts"
            action={
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  className="kairo-input"
                  style={{ width: '240px', height: '34px' }}
                  placeholder="Filter name, Reg No, branch..."
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                />
                <Button
                  size="sm"
                  variant={overdueOnly ? 'primary' : 'secondary'}
                  onClick={() => setOverdueOnly((v) => !v)}
                >
                  {overdueOnly ? 'Showing Overdue Only' : 'Overdue Only'}
                </Button>
              </div>
            }
          >
            <div className="kairo-grid kairo-grid-3">
              {filteredMembers.map((member) => {
                const mLoans = activeLoans.filter((l) => l.userId === member.id);
                const mOverdue = mLoans.filter((l) => l.status === 'overdue' || l.dueDate < todayIso());
                const mBookings = activeBookings.filter((b) => b.userId === member.id);
                const mPrints = awaitingOtpJobs.filter((j) => j.userId === member.id);
                return (
                  <div
                    key={member.id}
                    style={{
                      padding: '14px',
                      borderRadius: '12px',
                      border: mOverdue.length > 0 ? '1px solid var(--danger)' : '1px solid var(--border)',
                      background: 'var(--surface-muted)',
                      display: 'grid',
                      gap: '8px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '14.5px' }}>{member.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Reg No: <code>{member.memberCode}</code> · {member.branch}
                        </div>
                      </div>
                      <Badge tone={member.role === 'faculty' ? 'success' : 'info'}>{member.role}</Badge>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', fontSize: '12px' }}>
                      <Badge tone="primary">{mLoans.length} active loans</Badge>
                      {mOverdue.length > 0 && <Badge tone="danger">{mOverdue.length} overdue</Badge>}
                      <Badge tone="neutral">{mBookings.length} seats</Badge>
                      {mPrints.length > 0 && <Badge tone="warning">{mPrints.length} OTP print</Badge>}
                    </div>

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => sendQuickSelfReminder(member.memberCode)}
                      disabled={mLoans.length === 0}
                    >
                      <Bell size={13} /> Send Due Reminder ({member.memberCode})
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card
            title="All-Campus Active & Overdue Loans"
            subtitle="Manage circulation, renew deadlines, return copies, or remind borrowers directly"
            action={
              <Button size="sm" variant="secondary" onClick={() => navigate('/staff-management')}>
                Open Full Circulation Desk
              </Button>
            }
          >
            <Table
              columns={loanColumns}
              data={filteredCampusLoans}
              rowKey={(l) => l.id}
              emptyMessage="No matching active loans across campus."
            />
          </Card>

          <div className="kairo-grid kairo-grid-2">
            <Card
              title="Campus E-Print OTP Release Queue"
              subtitle="Jobs awaiting Staff OTP verification in Staff Portal"
              action={
                <Button size="sm" variant="primary" onClick={() => navigate('/staff-management')}>
                  Verify OTPs
                </Button>
              }
            >
              {awaitingOtpJobs.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
                  No print jobs awaiting OTP right now.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '8px' }}>
                  {awaitingOtpJobs.slice(0, 5).map((job) => (
                    <div
                      key={job.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'var(--surface-muted)',
                        border: '1px solid var(--border)',
                        fontSize: '13px',
                      }}
                    >
                      <div>
                        <strong>{job.fileName}</strong> ({job.id})
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {job.userName} · ₹{job.estimatedCost.toFixed(2)} · {job.station}
                        </div>
                      </div>
                      <Badge tone="warning">Awaiting OTP</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card
              title="Active Campus Seat Bookings"
              subtitle="Confirmed and checked-in student & faculty study slots"
              action={
                <Button size="sm" variant="secondary" onClick={() => navigate('/bookings')}>
                  View All Slots
                </Button>
              }
            >
              {activeBookings.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
                  No active seat reservations right now.
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '8px' }}>
                  {activeBookings.slice(0, 5).map((bk) => (
                    <div
                      key={bk.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'var(--surface-muted)',
                        border: '1px solid var(--border)',
                        fontSize: '13px',
                      }}
                    >
                      <div>
                        <strong>{bk.seatLabel}</strong> · {bk.userName}
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {bk.date} · {bk.startTime}–{bk.endTime}
                        </div>
                      </div>
                      <Badge tone={bk.status === 'checked-in' ? 'success' : 'primary'}>{bk.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STUDENT & FACULTY PERSONAL DASHBOARD (Strictly Own Records Only)
  // =========================================================================
  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="kairo-page-title">
              {isFaculty ? `Faculty Workspace — ${user?.name ?? 'Faculty'}` : `Welcome back, ${user?.name ?? 'Student'}`}
            </h1>
            <Badge tone={isFaculty ? 'success' : 'info'}>
              {isFaculty ? 'Faculty Research Access' : 'Personal Student Account'}
            </Badge>
          </div>
          <p className="kairo-page-subtitle">
            {user?.branch} · {isFaculty ? 'Faculty' : `Semester ${user?.semester}`} · Reg ID{' '}
            <strong>{user?.memberCode}</strong> · Showing only your personal loans, prints, bookings &amp; alerts
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {isFaculty ? (
            <>
              <Button onClick={() => navigate('/research-papers')}>
                <FlaskConical size={15} /> Research &amp; Journals
              </Button>
              <Button variant="secondary" onClick={() => navigate('/visual-studio')}>
                <Network size={15} /> Visual Studio
              </Button>
              <Button variant="secondary" onClick={() => navigate('/discover')}>
                <Search size={15} /> Catalog
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => navigate('/discover')}>
                <Search size={15} /> Search Books
              </Button>
              <Button variant="secondary" onClick={() => navigate('/visual-studio')}>
                <Network size={15} /> Visual Studio
              </Button>
              <Button variant="secondary" onClick={() => navigate('/eprint')}>
                <Printer size={15} /> My E-Print
              </Button>
              <Button onClick={() => navigate('/library-twin')}>
                <MapPin size={15} /> Twin Map
              </Button>
            </>
          )}
        </div>
      </div>

      {urgentDueLoans.length > 0 && (
        <Card
          title="My Quick Due-Book Return Reminders"
          subtitle={`Registered ID: ${user?.memberCode ?? user?.id} · Live IST: ${istClock.dateLabel}, ${istClock.timeLabel}`}
          style={{ marginBottom: '20px', borderColor: 'var(--warning)' }}
          action={
            <Button
              size="sm"
              variant="primary"
              onClick={() => sendQuickSelfReminder(user?.memberCode || user?.id || '')}
            >
              <Bell size={14} /> Send My Due Alerts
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
                      <Bell size={13} /> Remind Me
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

      {isFaculty ? (
        <Card
          title="Faculty Research & Teaching Toolkit"
          subtitle="Exclusive research tools & faculty-access academic repository"
          style={{ marginBottom: '20px' }}
        >
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Button size="sm" onClick={() => navigate('/research-papers')}>
              <FlaskConical size={14} /> Open Published Papers &amp; Journals Hub
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate('/visual-studio')}>
              <Network size={14} /> Convert Lecture PDF to Mind Maps (Napkin AI)
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate('/academic-documents')}>
              <FileText size={14} /> Faculty-Restricted Repo Docs
            </Button>
          </div>
        </Card>
      ) : (
        <Card
          title="Student Visual & Study Toolkit"
          subtitle="Convert study text or PDFs into Mind Maps, Tree Diagrams, Bar Graphs & Acronyms (Napkin AI)"
          style={{ marginBottom: '20px' }}
        >
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Button size="sm" onClick={() => navigate('/visual-studio')}>
              <Network size={14} /> Convert Text / PDF to Mind Maps &amp; Trees
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate('/exam-alerts')}>
              <Bell size={14} /> Exam Alerts &amp; Book Rack Guide
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate('/research-papers')}>
              <FlaskConical size={14} /> Published Papers &amp; Journals
            </Button>
          </div>
        </Card>
      )}

      <div className="kairo-grid kairo-grid-4" style={{ marginBottom: '20px' }}>
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>My Borrowed Books</span>
            <BookOpen size={18} color="var(--primary)" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{activeLoans.length}</div>
          <div style={{ fontSize: '12px', color: 'var(--danger)' }}>
            {activeLoans.filter((l) => l.status === 'overdue').length} overdue
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>My Saved &amp; E-Print</span>
            <Bookmark size={18} color="var(--success)" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{savedBooksCount}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
            {awaitingOtpJobs.length} of my print job(s) awaiting OTP
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>My Seat Bookings</span>
            <CalendarClock size={18} color="var(--info)" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{activeBookings.length}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>My upcoming study slots</div>
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-muted)' }}>My Unread Alerts</span>
            <Bell size={18} color="var(--warning)" />
          </div>
          <div style={{ fontSize: '28px', fontWeight: 800, marginTop: '8px' }}>{unreadNotifCount}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>Personal due &amp; exam alerts</div>
        </Card>
      </div>

      <div style={{ display: 'grid', gap: '20px' }}>
        <Card
          title="My Borrowed Books & Due Dates"
          subtitle={`Active loans issued to ${user?.name} (${user?.memberCode})`}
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

        <div className="kairo-grid kairo-grid-2">
          <Card
            title="My Seat Reservations"
            subtitle="Only your personal study pod & desk bookings"
            action={
              <Button size="sm" variant="secondary" onClick={() => navigate('/bookings')}>
                Book a Seat
              </Button>
            }
          >
            {activeBookings.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
                You have no upcoming seat reservations.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {activeBookings.map((bk) => (
                  <div
                    key={bk.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--surface-muted)',
                      border: '1px solid var(--border)',
                      fontSize: '13px',
                    }}
                  >
                    <div>
                      <strong>{bk.seatLabel}</strong> ({bk.id})
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {bk.date} · {bk.startTime}–{bk.endTime} · {bk.zone}
                      </div>
                    </div>
                    <Badge tone={bk.status === 'checked-in' ? 'success' : 'primary'}>{bk.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card
            title="My Recent E-Print Jobs & OTPs"
            subtitle="Only your personal E-Print orders"
            action={
              <Button size="sm" variant="secondary" onClick={() => navigate('/eprint')}>
                New Print Job
              </Button>
            }
          >
            {myJobs.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '13.5px' }}>
                You have no E-Print orders yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {myJobs.slice(0, 4).map((job) => (
                  <div
                    key={job.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'var(--surface-muted)',
                      border: '1px solid var(--border)',
                      fontSize: '13px',
                    }}
                  >
                    <div>
                      <strong>{job.fileName}</strong> ({job.id})
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        ₹{job.estimatedCost.toFixed(2)} · {job.paymentStatus === 'paid' ? `OTP: ${job.otp}` : 'Awaiting payment'}
                      </div>
                    </div>
                    <Badge tone={job.status === 'completed' ? 'success' : 'info'}>{job.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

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
            {visibleDocuments.slice(0, 3).map((doc) => (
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
