import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BellPlus,
  BellRing,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Globe,
  MapPin,
  RefreshCw,
  Search,
  WifiOff,
} from 'lucide-react';
import { Badge, Button, Card, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { apiGetJson, apiPost, isRemoteReady, kairoDataStore, localDataStore } from '@/services/dataStore';
import { ExamAlertsSnapshot, NotificationItem, UpcomingExamItem } from '@/types';
import { formatDate, formatDateTime, formatIstClock, todayIstIso } from '@/utils/date';

const EXAM_CATEGORIES = [
  'All',
  'GATE',
  'NPTEL',
  'SSC & Railways',
  'Banking (IBPS / RBI)',
  'AP State (APPSC)',
] as const;

const OFFLINE_BASELINE_SNAPSHOT: ExamAlertsSnapshot = {
  id: 'official-exam-alerts',
  syncedAt: new Date().toISOString(),
  portals: [
    { id: 'PORTAL-SSC', name: 'SSC Official Portal', shortName: 'SSC', category: 'SSC & Railways', url: 'https://ssc.gov.in/', description: 'Staff Selection Commission notifications & exam calendars.', reachable: false, httpStatus: 0, pageTitle: 'SSC', headlines: [], checkedAt: new Date().toISOString() },
    { id: 'PORTAL-RRB-GOV', name: 'RRB Indian Railways Portal', shortName: 'RRB Railways', category: 'SSC & Railways', url: 'https://rrb.indianrailways.gov.in/', description: 'Railway Recruitment Board centralized notices.', reachable: false, httpStatus: 0, pageTitle: 'RRB', headlines: [], checkedAt: new Date().toISOString() },
    { id: 'PORTAL-RRB-APPLY', name: 'RRB Application Portal', shortName: 'RRB Apply', category: 'SSC & Railways', url: 'https://www.rrbapply.gov.in/', description: 'RRB online application & city slip portal.', reachable: false, httpStatus: 0, pageTitle: 'RRB Apply', headlines: [], checkedAt: new Date().toISOString() },
    { id: 'PORTAL-IBPS', name: 'IBPS Official Website', shortName: 'IBPS', category: 'Banking (IBPS / RBI)', url: 'https://www.ibps.in/', description: 'IBPS PO, Clerk & RRB exam schedules.', reachable: false, httpStatus: 0, pageTitle: 'IBPS', headlines: [], checkedAt: new Date().toISOString() },
    { id: 'PORTAL-RBI', name: 'RBI Opportunities / Vacancies', shortName: 'RBI', category: 'Banking (IBPS / RBI)', url: 'https://opportunities.rbi.org.in/scripts/vacancies.aspx', description: 'RBI recruitment & vacancy circulars.', reachable: false, httpStatus: 0, pageTitle: 'RBI Opportunities', headlines: [], checkedAt: new Date().toISOString() },
    { id: 'PORTAL-APPSC', name: 'Andhra Pradesh Public Service Commission', shortName: 'APPSC', category: 'AP State (APPSC)', url: 'https://portal-psc.ap.gov.in/', description: 'APPSC Group services & departmental tests.', reachable: false, httpStatus: 0, pageTitle: 'APPSC', headlines: [], checkedAt: new Date().toISOString() },
    { id: 'PORTAL-SWAYAM-NPTEL', name: 'SWAYAM-NPTEL', shortName: 'SWAYAM-NPTEL', category: 'NPTEL', url: 'https://onlinecourses.nptel.ac.in/', description: 'SWAYAM-NPTEL course enrollment portal.', reachable: false, httpStatus: 0, pageTitle: 'SWAYAM-NPTEL', headlines: [], checkedAt: new Date().toISOString() },
    { id: 'PORTAL-NPTEL-FORM', name: 'NPTEL Exam Form Portal', shortName: 'NPTEL Exam Form', category: 'NPTEL', url: 'https://examform.nptel.ac.in/', description: 'NPTEL proctored exam form registration.', reachable: false, httpStatus: 0, pageTitle: 'NPTEL Exam Form', headlines: [], checkedAt: new Date().toISOString() },
    { id: 'PORTAL-GATE', name: 'GATE 2027 Official Website', shortName: 'GATE 2027', category: 'GATE', url: 'https://gate2027.iitm.ac.in/', description: 'IIT Madras GATE 2027 portal.', reachable: false, httpStatus: 0, pageTitle: 'GATE 2027', headlines: [], checkedAt: new Date().toISOString() },
  ],
  exams: [
    {
      id: 'EXM-IBPS-RRB-OA-PRE',
      title: 'IBPS RRB Office Assistant (Multipurpose) Prelims',
      authority: 'IBPS',
      category: 'Banking (IBPS / RBI)',
      examDate: '2026-12-12',
      dateWindow: 'Dec 12 – Dec 13, 2026',
      registrationStatus: 'Admit Card / Active Window',
      portalId: 'PORTAL-IBPS',
      portalUrl: 'https://www.ibps.in/',
      summary: 'CRP RRB Office Assistant preliminary computer-based test sessions.',
    },
    {
      id: 'EXM-NPTEL-EXAMS-2027',
      title: 'NPTEL Jan–Jun 2027 Proctored Certification Exams',
      authority: 'SWAYAM-NPTEL',
      category: 'NPTEL',
      examDate: '2027-03-20',
      dateWindow: 'Mar 20–21 & Apr 16–25, 2027',
      registrationStatus: 'Register on examform.nptel.ac.in',
      portalId: 'PORTAL-NPTEL-FORM',
      portalUrl: 'https://examform.nptel.ac.in/',
      summary: 'In-person proctored certification exams for 4, 8, and 12-week NPTEL courses.',
      recommendedBooks: [
        {
          examTag: 'NPTEL_C language',
          bookTitle: 'The C Programming Language',
          author: 'Dennis Ritchie (Kernighan & Ritchie)',
          rackNo: 'Rack 5A',
          rackId: 'RACK-5A',
          shelf: 'S1',
          zone: 'CSE & IT Stacks',
        },
      ],
    },
    {
      id: 'EXM-GATE-2027',
      title: 'GATE 2027 National Examination (IIT Madras)',
      authority: 'IIT Madras / GATE 2027',
      category: 'GATE',
      examDate: '2027-02-06',
      dateWindow: 'Feb 6, 7, 13, 14, 20 & 21, 2027',
      registrationStatus: 'City Allotment: Jan 4, 2027',
      portalId: 'PORTAL-GATE',
      portalUrl: 'https://gate2027.iitm.ac.in/',
      summary: 'National postgraduate engineering & science exam across 3 weekends.',
      recommendedBooks: [
        {
          examTag: 'GATE 2027 — Algorithms & Core CSE',
          bookTitle: 'Introduction to Algorithms',
          author: 'Thomas H. Cormen',
          rackNo: 'Rack A1',
          rackId: 'RACK-A1',
          shelf: 'S1',
          zone: 'CSE & IT Stacks',
        },
      ],
    },
  ],
  bookGuide: [
    {
      examTag: 'NPTEL_C language',
      bookTitle: 'The C Programming Language',
      author: 'Dennis Ritchie (Kernighan & Ritchie)',
      rackNo: 'Rack 5A',
      rackId: 'RACK-5A',
      shelf: 'S1',
      zone: 'CSE & IT Stacks',
    },
  ],
};

function daysUntilIst(targetDateIso: string, todayIsoStr: string): number | null {
  if (!targetDateIso) return null;
  const target = new Date(`${targetDateIso}T00:00:00+05:30`).getTime();
  const today = new Date(`${todayIsoStr}T00:00:00+05:30`).getTime();
  if (Number.isNaN(target) || Number.isNaN(today)) return null;
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export const ExamAlertsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { notify } = useToast();

  const [snapshot, setSnapshot] = useState<ExamAlertsSnapshot>(OFFLINE_BASELINE_SNAPSHOT);
  const [category, setCategory] = useState<(typeof EXAM_CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [alertingId, setAlertingId] = useState<string | null>(null);
  const [istClock, setIstClock] = useState(() => formatIstClock());

  useEffect(() => {
    const timer = window.setInterval(() => setIstClock(formatIstClock()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    isRemoteReady().then((ready) => {
      if (!ready) return;
      apiGetJson<ExamAlertsSnapshot>('/api/exams/upcoming')
        .then(setSnapshot)
        .catch(() => {});
    });
  }, []);

  const handleSyncPortals = async () => {
    setSyncing(true);
    try {
      if (await isRemoteReady()) {
        const fresh = await apiPost<ExamAlertsSnapshot>('/api/exams/sync');
        setSnapshot(fresh);
        const onlineCount = fresh.portals.filter((p) => p.reachable).length;
        notify(`Synced ${fresh.portals.length} official exam portals (${onlineCount} live reachable).`, 'success');
        return;
      }
      notify('Backend API is offline; showing baseline exam schedule.', 'warning');
    } catch {
      notify('Could not complete portal sync right now.', 'warning');
    } finally {
      setSyncing(false);
    }
  };

  const triggerExamAlert = async (exam?: UpcomingExamItem) => {
    if (!user) return;
    setAlertingId(exam?.id ?? 'ALL');
    try {
      if (await isRemoteReady()) {
        const res = await apiPost<{ createdCount: number; notifications: NotificationItem[] }>(
          '/api/exams/alert',
          {
            userId: user.id,
            memberCode: user.memberCode,
            ...(exam ? { examId: exam.id } : { category }),
          }
        );
        await localDataStore.operations.saveNotifications(res.notifications);
        if (res.createdCount > 0) {
          notify(`Created ${res.createdCount} upcoming exam alert notification(s) (IST).`, 'success');
        } else {
          notify('Exam alert already active for today in your Notifications Center.', 'info');
        }
        return;
      }

      const targets = snapshot.exams.filter((ex) => {
        if (exam) return ex.id === exam.id;
        return category === 'All' || ex.category === category;
      });
      const existing = await kairoDataStore.operations.getNotifications();
      const created: NotificationItem[] = targets.map((ex) => ({
        id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: user.id,
        title: `Upcoming Exam Alert: ${ex.title}`,
        message: `[Reg: ${user.memberCode} · ${ex.category}] Schedule: ${ex.dateWindow} (${ex.registrationStatus}) · Portal: ${ex.portalUrl}`,
        category: 'exam-alert',
        createdAt: new Date().toISOString(),
        actionPath: '/exam-alerts',
      }));
      await kairoDataStore.operations.saveNotifications([...created, ...existing]);
      notify(`Created ${created.length} exam alert notification(s).`, 'success');
    } finally {
      setAlertingId(null);
    }
  };

  const todayIst = todayIstIso();

  const filteredExams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...snapshot.exams]
      .filter((ex) => {
        if (category !== 'All' && ex.category !== category) return false;
        if (!q) return true;
        return `${ex.title} ${ex.authority} ${ex.category} ${ex.summary} ${ex.dateWindow}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.examDate.localeCompare(b.examDate));
  }, [snapshot.exams, category, query]);

  const filteredPortals = useMemo(() => {
    if (category === 'All') return snapshot.portals;
    return snapshot.portals.filter((p) => p.category === category);
  }, [snapshot.portals, category]);

  const reachableCount = snapshot.portals.filter((p) => p.reachable).length;

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <h1 className="kairo-page-title">Official Exam Alerts &amp; Upcoming Calendar</h1>
            <Badge tone="info">
              Live IST: {istClock.dateLabel} · {istClock.timeLabel}
            </Badge>
          </div>
          <p className="kairo-page-subtitle">
            Connected to SSC, RRB, IBPS, RBI, APPSC (Andhra State), SWAYAM-NPTEL, and GATE 2027 portals · Last synced {formatDateTime(snapshot.syncedAt)}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={handleSyncPortals} disabled={syncing}>
            <RefreshCw size={15} />
            <span>{syncing ? 'Syncing 9 Portals…' : 'Sync Official Portals'}</span>
          </Button>
          <Button variant="primary" onClick={() => triggerExamAlert()} disabled={alertingId !== null}>
            <BellRing size={15} />
            <span>{alertingId === 'ALL' ? 'Alerting…' : `Alert All (${filteredExams.length})`}</span>
          </Button>
        </div>
      </div>

      <Card style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '12px' }}>
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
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
              className="kairo-input"
              style={{ paddingLeft: '34px' }}
              placeholder="Search upcoming exams (SSC, RRB NTPC, IBPS, RBI, APPSC, NPTEL, GATE 2027)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
          {EXAM_CATEGORIES.map((cat) => (
            <Button
              key={cat}
              size="sm"
              variant={category === cat ? 'primary' : 'secondary'}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </Button>
          ))}
          <Badge tone={reachableCount > 0 ? 'success' : 'neutral'} style={{ marginLeft: 'auto' }}>
            {reachableCount}/{snapshot.portals.length} Official Portals Live
          </Badge>
        </div>
      </Card>

      <h2 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 12px' }}>
        Upcoming Exams &amp; Deadlines ({filteredExams.length})
      </h2>
      <div className="kairo-grid kairo-grid-2" style={{ marginBottom: '24px' }}>
        {filteredExams.map((exam) => {
          const days = daysUntilIst(exam.examDate, todayIst);
          const countdownLabel =
            days === null
              ? 'Scheduled'
              : days < 0
                ? 'Active / Window Started'
                : days === 0
                  ? 'Today (IST)'
                  : `In ${days} day(s)`;
          const tone = days !== null && days <= 7 ? 'warning' : 'primary';

          return (
            <Card key={exam.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  <Badge tone="info">{exam.category}</Badge>
                  <Badge tone={tone}>
                    <CalendarClock size={12} /> {countdownLabel}
                  </Badge>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>
                  Target: {formatDate(exam.examDate)}
                </span>
              </div>

              <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 700 }}>{exam.title}</h3>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--primary)', marginBottom: '6px' }}>
                {exam.authority} · {exam.dateWindow}
              </div>
              <p style={{ margin: '0 0 10px', fontSize: '13px', color: 'var(--text-muted)' }}>
                {exam.summary}
              </p>

              {exam.recommendedBooks && exam.recommendedBooks.length > 0 && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'var(--surface-muted)',
                    border: '1px solid var(--border)',
                    marginBottom: '12px',
                    display: 'grid',
                    gap: '6px',
                  }}
                >
                  <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--primary)', textTransform: 'uppercase' }}>
                    Recommended Books &amp; Shelf Location
                  </div>
                  {exam.recommendedBooks.map((bk) => (
                    <div
                      key={`${exam.id}-${bk.examTag}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                        fontSize: '12.5px',
                      }}
                    >
                      <div>
                        <strong>{bk.bookTitle}</strong> · {bk.author}
                        <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                          Tag: <code>{bk.examTag}</code> · <strong>{bk.rackNo}</strong> (Shelf {bk.shelf} · {bk.zone})
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => navigate(`/library-twin?rack=${encodeURIComponent(bk.rackId)}&shelf=${encodeURIComponent(bk.shelf)}`)}
                      >
                        <MapPin size={13} /> Locate {bk.rackNo}
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <Badge tone="neutral">{exam.registrationStatus}</Badge>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => triggerExamAlert(exam)}
                    disabled={alertingId === exam.id}
                  >
                    <BellPlus size={14} /> Alert Me
                  </Button>
                  <a
                    href={exam.portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="kairo-btn kairo-btn-primary kairo-btn-sm"
                  >
                    <ExternalLink size={14} /> Official Site
                  </a>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {snapshot.bookGuide && snapshot.bookGuide.length > 0 && (
        <Card
          title="Exam Book & Rack Quick Directory (Static Location Guide)"
          subtitle="Know exactly which reference book to read and which rack to visit (e.g., NPTEL_C language → Dennis Ritchie → Rack 5A)"
          style={{ marginBottom: '24px' }}
        >
          <div className="kairo-grid kairo-grid-2">
            {snapshot.bookGuide
              .filter((item) => {
                const q = query.trim().toLowerCase();
                if (!q) return true;
                return `${item.examTag} ${item.bookTitle} ${item.author} ${item.rackNo} ${item.zone}`
                  .toLowerCase()
                  .includes(q);
              })
              .map((item) => (
                <div
                  key={`${item.examTag}-${item.rackId}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px',
                    borderRadius: '10px',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-muted)',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'grid', gap: '3px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <Badge tone="primary">{item.examTag}</Badge>
                      <Badge tone="success">
                        {item.rackNo} · Shelf {item.shelf}
                      </Badge>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <BookOpen size={14} style={{ color: 'var(--primary)' }} />
                      <span>{item.bookTitle}</span>
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
                      Author: <strong>{item.author}</strong> · {item.zone}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => navigate(`/library-twin?rack=${encodeURIComponent(item.rackId)}&shelf=${encodeURIComponent(item.shelf)}`)}
                  >
                    <MapPin size={14} /> Locate {item.rackNo}
                  </Button>
                </div>
              ))}
          </div>
        </Card>
      )}

      <h2 style={{ fontSize: '16px', fontWeight: 700, margin: '0 0 12px' }}>
        Connected Official Exam Portals ({filteredPortals.length})
      </h2>
      <div className="kairo-grid kairo-grid-3">
        {filteredPortals.map((portal) => (
          <Card
            key={portal.id}
            title={portal.name}
            subtitle={portal.category}
            action={
              <Badge tone={portal.reachable ? 'success' : 'neutral'}>
                {portal.reachable ? (
                  <>
                    <CheckCircle2 size={12} /> Live ({portal.httpStatus})
                  </>
                ) : (
                  <>
                    <WifiOff size={12} /> Cached
                  </>
                )}
              </Badge>
            }
          >
            <p style={{ margin: '0 0 10px', fontSize: '13px', color: 'var(--text-muted)' }}>
              {portal.description}
            </p>
            {portal.headlines.length > 0 && (
              <ul style={{ margin: '0 0 10px', paddingLeft: '16px', fontSize: '12px', color: 'var(--text-muted)' }}>
                {portal.headlines.slice(0, 2).map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            )}
            <a
              href={portal.url}
              target="_blank"
              rel="noreferrer"
              className="kairo-btn kairo-btn-secondary kairo-btn-sm"
            >
              <Globe size={14} /> Open {portal.shortName}
            </a>
          </Card>
        ))}
      </div>
    </div>
  );
};
