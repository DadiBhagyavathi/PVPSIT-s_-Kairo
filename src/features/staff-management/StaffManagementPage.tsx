import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Archive,
  BarChart3,
  BookPlus,
  CheckCircle2,
  Database,
  Edit3,
  Globe,
  Megaphone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Badge, Button, Card, Modal, Table, TableColumn, useToast } from '@/components/common';
import { CAMPUS_MEMBERS } from '@/data';
import {
  importBooksCsv,
  importCopiesCsv,
  importDocumentsCsv,
  importLoansCsv,
} from '@/services/importers';
import { apiGetJson, apiPost, isRemoteReady, kairoDataStore, localDataStore, triggerPvpsitPortalSync } from '@/services/dataStore';
import { idbSaveFile } from '@/services/local';
import {
  AcademicDocument,
  Book,
  BookCopy,
  Booking,
  BookingStatus,
  CopyStatus,
  DocumentKind,
  Loan,
  NotificationItem,
  PrintJob,
  PrintPricingConfig,
  PrintStatus,
  StaffMember,
  User,
} from '@/types';
import { addDaysIso, todayIso } from '@/utils/date';

type StaffTab = 'analytics' | 'catalog' | 'eprint' | 'comms' | 'csv';

const CHART_COLORS = ['#6d28d9', '#2563eb', '#0f766e', '#d97706', '#dc2626', '#475569'];

export const StaffManagementPage: React.FC = () => {
  const { notify } = useToast();
  const [tab, setTab] = useState<StaffTab>('analytics');

  const [books, setBooks] = useState<Book[]>([]);
  const [copies, setCopies] = useState<BookCopy[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [pricing, setPricing] = useState<PrintPricingConfig>({ bwSingle: 2, bwDouble: 1.5, colorSingle: 8, colorDouble: 7 });
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [documents, setDocuments] = useState<AcademicDocument[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [members, setMembers] = useState<Array<Pick<User, 'id' | 'name' | 'branch' | 'role' | 'memberCode'>>>(CAMPUS_MEMBERS);

  // Catalog Add/Edit
  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newIsbn, setNewIsbn] = useState('');
  const [newBranch, setNewBranch] = useState('CSE');
  const [newSubject, setNewSubject] = useState('');
  const [newRack, setNewRack] = useState('RACK-A1');
  const [newShelf, setNewShelf] = useState('S1');
  const [editingBook, setEditingBook] = useState<Book | null>(null);

  // Circulation quick issue
  const [issueCopyId, setIssueCopyId] = useState('');
  const [issueUserId, setIssueUserId] = useState('USR-STU-01');

  // E-Print OTP Verification modal
  const [printStatusFilter, setPrintStatusFilter] = useState<'all' | PrintStatus>('all');
  const [verifyingJob, setVerifyingJob] = useState<PrintJob | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpError, setOtpError] = useState('');

  // Comms / Repo Upload
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceMsg, setAnnounceMsg] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docType, setDocType] = useState<DocumentKind>('question-paper');
  const [docBranch, setDocBranch] = useState('CSE');
  const [docSemester, setDocSemester] = useState('6');
  const [docSubject, setDocSubject] = useState('');
  const [docAccess, setDocAccess] = useState<'students' | 'faculty' | 'public'>('students');
  const [docFile, setDocFile] = useState<File | null>(null);

  // CSV Importer & Destructive Confirm Modal
  const [csvTarget, setCsvTarget] = useState<'books' | 'copies' | 'loans' | 'documents'>('books');
  const [csvText, setCsvText] = useState('');
  const [importReport, setImportReport] = useState<string[]>([]);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => Promise<void> } | null>(null);
  const [syncingPortal, setSyncingPortal] = useState(false);

  useEffect(() => {
    Promise.all([
      kairoDataStore.catalog.getBooks(),
      kairoDataStore.catalog.getCopies(),
      kairoDataStore.catalog.getLoans(),
      kairoDataStore.operations.getPrintJobs(),
      kairoDataStore.operations.getPrintPricing(),
      kairoDataStore.operations.getBookings(),
      kairoDataStore.documents.getDocuments(),
      kairoDataStore.operations.getStaff(),
    ]).then(([b, c, l, j, pr, bk, d, st]) => {
      setBooks(b);
      setCopies(c);
      setLoans(l);
      setJobs(j);
      setPricing(pr);
      setBookings(bk);
      setDocuments(d);
      setStaff(st);
      const firstAvail = c.find((cp) => cp.status === 'available');
      if (firstAvail) setIssueCopyId(firstAvail.id);
    });
    isRemoteReady().then((ready) => {
      if (!ready) return;
      apiGetJson<User[]>('/api/users')
        .then((users) => {
          if (users.length > 0) setMembers(users);
        })
        .catch(() => {});
    });
  }, []);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const booksByBranch = useMemo(() => {
    const counts = new Map<string, number>();
    books.filter((b) => !b.archived).forEach((b) => counts.set(b.branch, (counts.get(b.branch) ?? 0) + 1));
    return Array.from(counts.entries()).map(([branch, count]) => ({ branch, count }));
  }, [books]);

  const copyStatusData = useMemo(() => {
    const counts = new Map<string, number>();
    copies.forEach((c) => counts.set(c.status, (counts.get(c.status) ?? 0) + 1));
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [copies]);

  const overdueLoans = useMemo(() => loans.filter((l) => l.status === 'overdue'), [loans]);
  const openLoans = useMemo(() => loans.filter((l) => l.status !== 'returned'), [loans]);

  const handleStaffStatusCycle = async (member: StaffMember) => {
    const order: StaffMember['status'][] = ['on-duty', 'break', 'off-duty'];
    const nextStatus = order[(order.indexOf(member.status) + 1) % order.length];
    const next = staff.map((s) => (s.id === member.id ? { ...s, status: nextStatus } : s));
    setStaff(next);
    await kairoDataStore.operations.saveStaff(next);
    notify(`${member.name} marked ${nextStatus}.`, 'info');
  };

  // Catalog actions
  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newAuthor.trim()) return;
    const id = `BK-${Date.now().toString().slice(-3)}`;
    const newBook: Book = {
      id,
      title: newTitle.trim(),
      author: newAuthor.trim(),
      authors: [newAuthor.trim()],
      isbn: newIsbn.trim() || 'Sample-ISBN',
      edition: '1st Edition',
      category: 'Core Textbook',
      subject: newSubject.trim() || newBranch,
      branch: newBranch,
      semester: '6',
      ddc: '005',
      year: 2026,
      archived: false,
      rackId: newRack,
      shelf: newShelf,
      coverColor: '#6d28d9',
      rating: 4.5,
      tags: [newBranch.toLowerCase()],
    };
    const newCopy: BookCopy = {
      id: `CP-${Date.now().toString().slice(-4)}`,
      bookId: id,
      barcode: `PVP-${id}`,
      locationId: `LOC-F1-${newRack}-${newShelf}`,
      floor: 1,
      section: `${newBranch} Stacks`,
      rack: newRack,
      shelf: newShelf,
      status: 'available',
    };
    const nextBooks = [newBook, ...books];
    const nextCopies = [newCopy, ...copies];
    setBooks(nextBooks);
    setCopies(nextCopies);
    await kairoDataStore.catalog.saveBooks(nextBooks);
    await kairoDataStore.catalog.saveCopies(nextCopies);
    setNewTitle('');
    setNewAuthor('');
    setNewIsbn('');
    setNewSubject('');
    notify(`Added "${newBook.title}" and copy ${newCopy.barcode}.`, 'success');
  };

  const handleSaveBookEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBook) return;
    const nextBooks = books.map((b) =>
      b.id === editingBook.id
        ? { ...editingBook, authors: [editingBook.author, ...editingBook.authors.slice(1)] }
        : b
    );
    const nextCopies = copies.map((c) =>
      c.bookId === editingBook.id
        ? {
            ...c,
            rack: editingBook.rackId,
            shelf: editingBook.shelf,
            locationId: `LOC-F${c.floor}-${editingBook.rackId}-${editingBook.shelf}`,
          }
        : c
    );
    setBooks(nextBooks);
    setCopies(nextCopies);
    await kairoDataStore.catalog.saveBooks(nextBooks);
    await kairoDataStore.catalog.saveCopies(nextCopies);
    setEditingBook(null);
    notify(`Updated "${editingBook.title}".`, 'success');
  };

  const handleAddCopy = async (book: Book) => {
    const existingCount = copies.filter((c) => c.bookId === book.id).length;
    const suffix = String.fromCharCode(65 + existingCount);
    const newCopy: BookCopy = {
      id: `CP-${Date.now().toString().slice(-4)}`,
      bookId: book.id,
      barcode: `PVP-${book.id.replace('BK-', '')}-${suffix}`,
      locationId: `LOC-F1-${book.rackId}-${book.shelf}`,
      floor: 1,
      section: `${book.branch} Stacks`,
      rack: book.rackId,
      shelf: book.shelf,
      status: 'available',
    };
    const nextCopies = [...copies, newCopy];
    setCopies(nextCopies);
    await kairoDataStore.catalog.saveCopies(nextCopies);
    notify(`Added copy ${newCopy.barcode} to ${book.title}.`, 'success');
  };

  const handleCopyStatusToggle = async (copy: BookCopy) => {
    if (copy.status === 'loaned') return;
    const nextStatus: CopyStatus = copy.status === 'available' ? 'maintenance' : 'available';
    const nextCopies = copies.map((c) =>
      c.id === copy.id ? { ...c, status: nextStatus, reservedBy: undefined } : c
    );
    setCopies(nextCopies);
    await kairoDataStore.catalog.saveCopies(nextCopies);
    notify(`Copy ${copy.barcode} set to ${nextStatus}.`, 'info');
  };

  const requestArchiveToggle = (book: Book) => {
    setConfirmAction({
      title: book.archived ? 'Restore Book?' : 'Archive Book?',
      message: `${book.archived ? 'Restore' : 'Archive'} "${book.title}" (${book.id})? Archived books are hidden from Student Book Discovery.`,
      onConfirm: async () => {
        const next = books.map((b) => (b.id === book.id ? { ...b, archived: !b.archived } : b));
        setBooks(next);
        await kairoDataStore.catalog.saveBooks(next);
        notify(`${book.title} ${book.archived ? 'restored' : 'archived'}.`, 'info');
      },
    });
  };

  const handleIssueCopy = async () => {
    const copy = copies.find((c) => c.id === issueCopyId && c.status === 'available');
    if (!copy) {
      notify('Select an available copy to issue.', 'warning');
      return;
    }
    const member = members.find((m) => m.id === issueUserId);
    const userName = member?.name ?? issueUserId;

    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ loan: Loan; copy: BookCopy }>('/api/loans/borrow', {
          bookId: copy.bookId,
          copyId: copy.id,
          userId: issueUserId,
          userName,
        });
        const nextLoans = [res.loan, ...loans];
        const nextCopies = copies.map((c) => (c.id === copy.id ? res.copy : c));
        setLoans(nextLoans);
        setCopies(nextCopies);
        await localDataStore.catalog.saveLoans(nextLoans);
        await localDataStore.catalog.saveCopies(nextCopies);
        const firstAvail = nextCopies.find((cp) => cp.status === 'available');
        setIssueCopyId(firstAvail?.id ?? '');
        notify(`Issued copy ${copy.barcode} (${res.loan.id}) to ${userName}.`, 'success');
        return;
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to issue copy.', 'warning');
        return;
      }
    }

    const newLoan: Loan = {
      id: `LN-${Date.now().toString().slice(-4)}`,
      userId: issueUserId,
      userName,
      bookCopyId: copy.id,
      bookId: copy.bookId,
      issueDate: todayIso(),
      dueDate: addDaysIso(14),
      status: 'active',
    };
    const nextLoans = [newLoan, ...loans];
    const nextCopies = copies.map((c) => (c.id === copy.id ? { ...c, status: 'loaned' as const } : c));
    setLoans(nextLoans);
    setCopies(nextCopies);
    await kairoDataStore.catalog.saveLoans(nextLoans);
    await kairoDataStore.catalog.saveCopies(nextCopies);
    const firstAvail = nextCopies.find((cp) => cp.status === 'available');
    setIssueCopyId(firstAvail?.id ?? '');
    notify(`Issued copy ${copy.barcode} (${newLoan.id}) to ${userName}.`, 'success');
  };

  const handleReturnLoan = async (loan: Loan) => {
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ loan: Loan; copy: BookCopy | null }>(`/api/loans/${loan.id}/return`);
        const nextLoans = loans.map((l) => (l.id === loan.id ? res.loan : l));
        const nextCopies = res.copy
          ? copies.map((c) => (c.id === res.copy!.id ? res.copy! : c))
          : copies;
        setLoans(nextLoans);
        setCopies(nextCopies);
        await localDataStore.catalog.saveLoans(nextLoans);
        await localDataStore.catalog.saveCopies(nextCopies);
        notify(`Returned loan ${loan.id}.`, 'success');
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
    notify(`Returned loan ${loan.id}.`, 'success');
  };

  const handleRenewLoan = async (loan: Loan) => {
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ loan: Loan }>(`/api/loans/${loan.id}/renew`);
        const nextLoans = loans.map((l) => (l.id === loan.id ? res.loan : l));
        setLoans(nextLoans);
        await localDataStore.catalog.saveLoans(nextLoans);
        notify(`Extended loan ${loan.id} due date to ${res.loan.dueDate}.`, 'info');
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
    notify(`Extended loan ${loan.id} due date to ${nextDue}.`, 'info');
  };

  // E-Print Staff OTP Verification
  const filteredJobs = useMemo(
    () => jobs.filter((j) => printStatusFilter === 'all' || j.status === printStatusFilter),
    [jobs, printStatusFilter]
  );

  const handleVerifyOtpAndPrint = async () => {
    if (!verifyingJob) return;
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ job: PrintJob }>(`/api/print-jobs/${verifyingJob.id}/verify-otp`, {
          otp: otpInput.trim(),
        });
        const next = jobs.map((j) => (j.id === verifyingJob.id ? res.job : j));
        setJobs(next);
        await localDataStore.operations.savePrintJobs(next);
        setVerifyingJob(null);
        setOtpInput('');
        setOtpError('');
        notify(`OTP verified for ${res.job.id}. Printing started.`, 'success');
        return;
      } catch (err) {
        setOtpError(err instanceof Error ? err.message : 'OTP does not match. Release blocked.');
        return;
      }
    }

    if (otpInput.trim() !== verifyingJob.otp) {
      setOtpError('OTP does not match. Release blocked.');
      return;
    }
    const next = jobs.map((j) => (j.id === verifyingJob.id ? { ...j, status: 'printing' as const } : j));
    setJobs(next);
    await kairoDataStore.operations.savePrintJobs(next);
    setVerifyingJob(null);
    setOtpInput('');
    setOtpError('');
    notify(`OTP verified for ${verifyingJob.id}. Printing started.`, 'success');
  };

  const updatePrintStatus = async (job: PrintJob, status: PrintStatus) => {
    if (await isRemoteReady()) {
      try {
        const res = await apiPost<{ job: PrintJob }>(`/api/print-jobs/${job.id}/status`, { status });
        const next = jobs.map((j) => (j.id === job.id ? res.job : j));
        setJobs(next);
        await localDataStore.operations.savePrintJobs(next);
        notify(`Job ${job.id} marked ${status}.`, 'info');
        return;
      } catch {
        // Fallback below
      }
    }
    const next = jobs.map((j) => (j.id === job.id ? { ...j, status } : j));
    setJobs(next);
    await kairoDataStore.operations.savePrintJobs(next);
    notify(`Job ${job.id} marked ${status}.`, 'info');
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    await kairoDataStore.operations.savePrintPricing(pricing);
    notify('Updated demo E-Print pricing table.', 'success');
  };

  // Announcements & Document Upload
  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announceTitle.trim() || !announceMsg.trim()) return;
    const current = await kairoDataStore.operations.getNotifications();
    const notif: NotificationItem = {
      id: `NTF-${Date.now()}`,
      userId: 'USR-STU-01',
      title: announceTitle.trim(),
      message: announceMsg.trim(),
      category: 'announcement',
      createdAt: new Date().toISOString(),
      actionPath: '/notifications',
    };
    await kairoDataStore.operations.saveNotifications([notif, ...current]);
    setAnnounceTitle('');
    setAnnounceMsg('');
    notify('Broadcast announcement sent to student & faculty feed.', 'success');
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docTitle.trim()) return;
    let blobId: string | undefined;
    let fileName = 'sample-doc.pdf';
    if (docFile) {
      blobId = `repo-${Date.now()}`;
      fileName = docFile.name;
      await idbSaveFile({
        id: blobId,
        name: docFile.name,
        type: docFile.type || 'application/pdf',
        size: docFile.size,
        blob: docFile,
        uploadedAt: new Date().toISOString(),
      });
    }
    const newDoc: AcademicDocument = {
      id: `DOC-${Date.now().toString().slice(-4)}`,
      title: docTitle.trim(),
      documentType: docType,
      department: docBranch,
      branch: docBranch,
      semester: docSemester,
      subject: docSubject.trim() || 'General',
      academicYear: '2026-27',
      fileName,
      fileUrl: '/sample-files/cs301-algorithms-exam-2025.pdf',
      fileBlobId: blobId,
      uploadedBy: 'Central Library Staff',
      uploadedAt: todayIso(),
      accessLevel: docAccess,
      verified: true,
    };
    const next = [newDoc, ...documents];
    setDocuments(next);
    await kairoDataStore.documents.saveDocuments(next);

    const currentNotifs = await kairoDataStore.operations.getNotifications();
    await kairoDataStore.operations.saveNotifications([
      {
        id: `NTF-${Date.now()}`,
        userId: 'USR-STU-01',
        title: `New ${docType === 'question-paper' ? 'Question Paper' : 'Repository Document'}`,
        message: `"${newDoc.title}" (${newDoc.branch} Sem ${newDoc.semester}) was added to the Academic Repository.`,
        category: docType === 'question-paper' ? 'question-paper' : 'document',
        createdAt: new Date().toISOString(),
        actionPath: '/academic-documents',
      },
      ...currentNotifs,
    ]);

    setDocTitle('');
    setDocSubject('');
    setDocFile(null);
    notify(`Uploaded "${newDoc.title}" to Academic Repository.`, 'success');
  };

  const updateBookingStatus = async (booking: Booking, status: BookingStatus) => {
    let remoteUpdated = false;
    if (await isRemoteReady()) {
      try {
        await apiPost(`/api/bookings/${booking.id}/status`, { status });
        remoteUpdated = true;
      } catch {
        // Fallback to array save below
      }
    }
    const next = bookings.map((x) => (x.id === booking.id ? { ...x, status } : x));
    setBookings(next);
    if (remoteUpdated) {
      await localDataStore.operations.saveBookings(next);
    } else {
      await kairoDataStore.operations.saveBookings(next);
    }
    notify(`Booking ${booking.id} marked ${status}.`, 'info');
  };

  // CSV Import & Reset
  const handleImportCsv = async () => {
    if (!csvText.trim()) {
      setImportReport(['Paste or select a CSV file first.']);
      return;
    }
    if (csvTarget === 'books') {
      const res = importBooksCsv(csvText);
      if (res.rows.length > 0) {
        setBooks(res.rows);
        await kairoDataStore.catalog.saveBooks(res.rows);
      }
      setImportReport([`Imported ${res.rows.length} books.`, ...res.errors]);
    } else if (csvTarget === 'copies') {
      const res = importCopiesCsv(csvText);
      if (res.rows.length > 0) {
        setCopies(res.rows);
        await kairoDataStore.catalog.saveCopies(res.rows);
      }
      setImportReport([`Imported ${res.rows.length} copies.`, ...res.errors]);
    } else if (csvTarget === 'loans') {
      const res = importLoansCsv(csvText);
      if (res.rows.length > 0) {
        setLoans(res.rows);
        await kairoDataStore.catalog.saveLoans(res.rows);
      }
      setImportReport([`Imported ${res.rows.length} loans.`, ...res.errors]);
    } else {
      const res = importDocumentsCsv(csvText);
      if (res.rows.length > 0) {
        setDocuments(res.rows);
        await kairoDataStore.documents.saveDocuments(res.rows);
      }
      setImportReport([`Imported ${res.rows.length} documents.`, ...res.errors]);
    }
  };

  const handleSyncPortal = async () => {
    setSyncingPortal(true);
    try {
      const snap = await triggerPvpsitPortalSync();
      setStaff(snap.staff);
      notify(`Synced ${snap.staff.length} staff profiles from PVPSIT portal.`, 'success');
    } catch {
      notify('Could not reach PVPSIT portal right now.', 'warning');
    } finally {
      setSyncingPortal(false);
    }
  };

  const bookColumns: TableColumn<Book>[] = [
    {
      key: 'title',
      header: 'Book',
      sortValue: (b) => b.title,
      render: (b) => (
        <div>
          <strong>{b.title}</strong>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {b.id} · {b.author} · {b.branch} Sem {b.semester}
          </div>
        </div>
      ),
    },
    { key: 'loc', header: 'Location', render: (b) => `${b.rackId} · Shelf ${b.shelf}` },
    {
      key: 'copies',
      header: 'Copies',
      render: (b) => {
        const list = copies.filter((c) => c.bookId === b.id);
        const avail = list.filter((c) => c.status === 'available').length;
        return <Badge tone={avail > 0 ? 'success' : 'warning'}>{avail}/{list.length} avail</Badge>;
      },
    },
    {
      key: 'status',
      header: 'State',
      render: (b) => <Badge tone={b.archived ? 'neutral' : 'success'}>{b.archived ? 'Archived' : 'Active'}</Badge>,
    },
    {
      key: 'action',
      header: 'Actions',
      render: (b) => (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <Button size="sm" variant="secondary" onClick={() => setEditingBook({ ...b })}>
            <Edit3 size={13} /> Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={() => handleAddCopy(b)}>
            <Plus size={13} /> +Copy
          </Button>
          <Button size="sm" variant={b.archived ? 'secondary' : 'danger'} onClick={() => requestArchiveToggle(b)}>
            <Archive size={13} /> {b.archived ? 'Restore' : 'Archive'}
          </Button>
        </div>
      ),
    },
  ];

  const printColumns: TableColumn<PrintJob>[] = [
    {
      key: 'id',
      header: 'Job',
      render: (j) => (
        <div>
          <strong>{j.id}</strong> · {j.userName}
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {j.fileName} (Pages {j.pageRange} × {j.copies}) · {j.station}
          </div>
        </div>
      ),
    },
    { key: 'pay', header: 'Payment', render: (j) => <Badge tone={j.paymentStatus === 'paid' ? 'success' : 'warning'}>{j.paymentStatus} (₹{j.estimatedCost})</Badge> },
    { key: 'status', header: 'Status', render: (j) => <Badge tone="info">{j.status}</Badge> },
    {
      key: 'ops',
      header: 'Staff Controls',
      render: (j) => (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {j.status === 'awaiting-otp' && (
            <Button size="sm" onClick={() => { setVerifyingJob(j); setOtpInput(''); setOtpError(''); }}>
              <ShieldCheck size={13} /> Verify OTP
            </Button>
          )}
          {j.status === 'printing' && (
            <>
              <Button size="sm" variant="primary" onClick={() => updatePrintStatus(j, 'completed')}>
                <CheckCircle2 size={13} /> Complete
              </Button>
              <Button size="sm" variant="danger" onClick={() => updatePrintStatus(j, 'failed')}>
                Fail
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Staff Portal &amp; Analytics</h1>
          <p className="kairo-page-subtitle">
            Catalog CRUD, circulation desk, OTP-gated E-Print queue, repository uploads, bookings, and CSV importer.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Button variant="primary" size="sm" onClick={handleSyncPortal} disabled={syncingPortal}>
            <Globe size={14} /> {syncingPortal ? 'Syncing...' : 'Sync PVPSIT Portal'}
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() =>
              setConfirmAction({
                title: 'Reset All Demo Data?',
                message: 'This will wipe local & API edits and re-seed from data-input/*.csv.',
                onConfirm: async () => {
                  await kairoDataStore.resetAll();
                  window.location.reload();
                },
              })
            }
          >
            <RefreshCw size={14} /> Reset Demo Data
          </Button>
        </div>
      </div>

      <Card style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {([
            ['analytics', 'Analytics & Roster', <BarChart3 key="a" size={14} />],
            ['catalog', 'Catalog & Circulation', <BookPlus key="b" size={14} />],
            ['eprint', 'E-Print Queue & OTP', <Printer key="c" size={14} />],
            ['comms', 'Repo, Alerts & Bookings', <Megaphone key="d" size={14} />],
            ['csv', 'CSV Importer', <Database key="e" size={14} />],
          ] as const).map(([key, label, icon]) => (
            <Button key={key} size="sm" variant={tab === key ? 'primary' : 'secondary'} onClick={() => setTab(key)}>
              {icon} {label}
            </Button>
          ))}
        </div>
      </Card>

      {tab === 'analytics' && (
        <div style={{ display: 'grid', gap: '20px' }}>
          <div className="kairo-grid kairo-grid-4">
            <Card>
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Active Titles</div>
              <div style={{ fontSize: '26px', fontWeight: 800 }}>{books.filter((b) => !b.archived).length}</div>
            </Card>
            <Card>
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Total Copies</div>
              <div style={{ fontSize: '26px', fontWeight: 800 }}>{copies.length}</div>
            </Card>
            <Card>
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Overdue Loans</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--danger)' }}>{overdueLoans.length}</div>
            </Card>
            <Card>
              <div style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>Print Queue</div>
              <div style={{ fontSize: '26px', fontWeight: 800 }}>{jobs.filter((j) => j.status === 'awaiting-otp').length} awaiting OTP</div>
            </Card>
          </div>

          <div className="kairo-grid kairo-grid-2">
            <Card title="Books by Branch" subtitle="Active catalog distribution">
              <div style={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <BarChart data={booksByBranch}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="branch" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#6d28d9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Copy Availability Breakdown" subtitle="Physical copy status">
              <div style={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={copyStatusData} dataKey="value" nameKey="name" outerRadius={85} label>
                      {copyStatusData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card title="PVPSIT Central Library Staff Roster" subtitle="Click status badge to update duty shift status">
            <div className="kairo-grid kairo-grid-3">
              {staff.map((s) => (
                <div key={s.id} style={{ display: 'flex', gap: '10px', alignItems: 'center', justifyContent: 'space-between', padding: '10px', border: '1px solid var(--border)', borderRadius: '10px' }}>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', minWidth: 0 }}>
                    {s.photoUrl && (
                      <img src={s.photoUrl} alt={s.name} style={{ width: '44px', height: '48px', borderRadius: '8px', objectFit: 'cover' }} />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '14px' }}>{s.name}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{s.role} · {s.desk}</div>
                    </div>
                  </div>
                  <Button size="sm" variant={s.status === 'on-duty' ? 'primary' : 'secondary'} onClick={() => handleStaffStatusCycle(s)}>
                    {s.status}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'catalog' && (
        <div style={{ display: 'grid', gap: '20px' }}>
          <Card title="Add Book & Copy" subtitle="Creates book + initial barcode copy on Floor 1">
            <form onSubmit={handleAddBook} className="kairo-grid kairo-grid-4" style={{ alignItems: 'end' }}>
              <input className="kairo-input" placeholder="Book Title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
              <input className="kairo-input" placeholder="Author" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} required />
              <input className="kairo-input" placeholder="ISBN" value={newIsbn} onChange={(e) => setNewIsbn(e.target.value)} />
              <input className="kairo-input" placeholder="Subject" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} />
              <select className="kairo-select" value={newBranch} onChange={(e) => setNewBranch(e.target.value)}>
                <option value="CSE">CSE</option>
                <option value="CSM">CSM</option>
                <option value="IT">IT</option>
                <option value="ECE">ECE</option>
                <option value="EEE">EEE</option>
                <option value="ME">ME</option>
              </select>
              <select className="kairo-select" value={newRack} onChange={(e) => setNewRack(e.target.value)}>
                {['RACK-A1', 'RACK-A2', 'RACK-B1', 'RACK-B2', 'RACK-C1', 'RACK-C2', 'RACK-R1', 'RACK-R2'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <select className="kairo-select" value={newShelf} onChange={(e) => setNewShelf(e.target.value)}>
                <option value="S1">Shelf S1</option>
                <option value="S2">Shelf S2</option>
                <option value="S3">Shelf S3</option>
              </select>
              <Button type="submit">Add to Catalog</Button>
            </form>
          </Card>

          <Card title="Circulation Desk (Issue, Renew & Overdue Monitor)">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px', alignItems: 'center' }}>
              <select className="kairo-select" style={{ width: 'auto', minWidth: '240px' }} value={issueCopyId} onChange={(e) => setIssueCopyId(e.target.value)}>
                {copies.filter((c) => c.status === 'available').map((c) => (
                  <option key={c.id} value={c.id}>{c.barcode} ({c.bookId} · {c.rack})</option>
                ))}
              </select>
              <select className="kairo-select" style={{ width: 'auto', minWidth: '210px' }} value={issueUserId} onChange={(e) => setIssueUserId(e.target.value)}>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.id} · {m.role})
                  </option>
                ))}
              </select>
              <Button size="sm" onClick={handleIssueCopy}>Issue Copy (14d)</Button>
            </div>

            {openLoans.length > 0 && (
              <div style={{ display: 'grid', gap: '8px', marginBottom: '16px' }}>
                <strong style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                  Active &amp; Overdue Loans ({openLoans.length} open · {overdueLoans.length} overdue)
                </strong>
                {openLoans.map((l) => (
                  <div
                    key={l.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: l.status === 'overdue' ? 'var(--danger-soft)' : 'var(--surface-muted)',
                    }}
                  >
                    <span style={{ fontSize: '13px' }}>
                      <strong>{l.id}</strong> · {bookMap.get(l.bookId)?.title ?? l.bookId} · {l.userName} · Copy {l.bookCopyId} (Due {l.dueDate})
                    </span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <Button size="sm" variant="secondary" onClick={() => handleRenewLoan(l)}>
                        <RotateCcw size={13} /> Renew +7d
                      </Button>
                      <Button size="sm" onClick={() => handleReturnLoan(l)}>Mark Returned</Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: 'grid', gap: '8px' }}>
              <strong style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Copy Maintenance Toggle (Non-loaned copies)
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {copies.filter((c) => c.status !== 'loaned').slice(0, 12).map((c) => (
                  <Button
                    key={c.id}
                    size="sm"
                    variant={c.status === 'maintenance' ? 'danger' : 'secondary'}
                    onClick={() => handleCopyStatusToggle(c)}
                    title={`Toggle ${c.barcode} between available and maintenance`}
                  >
                    {c.barcode}: {c.status}
                  </Button>
                ))}
              </div>
            </div>
          </Card>

          <Card title="Catalog Inventory" subtitle="Edit, add copies, sort, or archive/restore titles">
            <Table columns={bookColumns} data={books} rowKey={(b) => b.id} />
          </Card>
        </div>
      )}

      {tab === 'eprint' && (
        <div style={{ display: 'grid', gap: '20px' }}>
          <Card title="Demo Price Table Configuration" subtitle="Live cost calculator uses these per-page INR rates">
            <form onSubmit={handleSavePricing} className="kairo-grid kairo-grid-4" style={{ alignItems: 'end' }}>
              <label style={{ display: 'grid', gap: '4px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>B&amp;W Single (₹)</span>
                <input type="number" step="0.5" className="kairo-input" value={pricing.bwSingle} onChange={(e) => setPricing({ ...pricing, bwSingle: Number(e.target.value) })} />
              </label>
              <label style={{ display: 'grid', gap: '4px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>B&amp;W Double (₹)</span>
                <input type="number" step="0.5" className="kairo-input" value={pricing.bwDouble} onChange={(e) => setPricing({ ...pricing, bwDouble: Number(e.target.value) })} />
              </label>
              <label style={{ display: 'grid', gap: '4px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600 }}>Colour Single (₹)</span>
                <input type="number" step="0.5" className="kairo-input" value={pricing.colorSingle} onChange={(e) => setPricing({ ...pricing, colorSingle: Number(e.target.value) })} />
              </label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'end' }}>
                <label style={{ display: 'grid', gap: '4px', flex: 1 }}>
                  <span style={{ fontSize: '12px', fontWeight: 600 }}>Colour Double (₹)</span>
                  <input type="number" step="0.5" className="kairo-input" value={pricing.colorDouble} onChange={(e) => setPricing({ ...pricing, colorDouble: Number(e.target.value) })} />
                </label>
                <Button type="submit" size="md">Save</Button>
              </div>
            </form>
          </Card>

          <Card
            title="E-Print Queue (OTP Gated Release)"
            action={
              <select className="kairo-select" style={{ width: 'auto' }} value={printStatusFilter} onChange={(e) => setPrintStatusFilter(e.target.value as 'all' | PrintStatus)}>
                <option value="all">All Statuses</option>
                <option value="awaiting-payment">Awaiting Payment</option>
                <option value="awaiting-otp">Awaiting OTP</option>
                <option value="printing">Printing</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            }
          >
            <Table columns={printColumns} data={filteredJobs} rowKey={(j) => j.id} />
          </Card>
        </div>
      )}

      {tab === 'comms' && (
        <div style={{ display: 'grid', gap: '20px' }}>
          <Card title="Upload Academic Repository Document" subtitle="PDFs are stored in IndexedDB">
            <form onSubmit={handleUploadDocument} className="kairo-grid kairo-grid-3" style={{ alignItems: 'end' }}>
              <input className="kairo-input" placeholder="Document Title" value={docTitle} onChange={(e) => setDocTitle(e.target.value)} required />
              <select className="kairo-select" value={docType} onChange={(e) => setDocType(e.target.value as DocumentKind)}>
                <option value="question-paper">Question Paper</option>
                <option value="study-material">Study Material</option>
                <option value="notice">Notice</option>
                <option value="newspaper-clipping">Newspaper Clipping</option>
                <option value="department-document">Department Document</option>
              </select>
              <input className="kairo-input" placeholder="Subject" value={docSubject} onChange={(e) => setDocSubject(e.target.value)} />
              <input className="kairo-input" placeholder="Branch (CSE, ECE...)" value={docBranch} onChange={(e) => setDocBranch(e.target.value)} />
              <input className="kairo-input" placeholder="Semester" value={docSemester} onChange={(e) => setDocSemester(e.target.value)} />
              <select className="kairo-select" value={docAccess} onChange={(e) => setDocAccess(e.target.value as typeof docAccess)}>
                <option value="students">Access: Students &amp; Faculty</option>
                <option value="faculty">Access: Faculty Only</option>
                <option value="public">Access: Public</option>
              </select>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', gridColumn: '1 / -1' }}>
                <input type="file" accept="application/pdf,.pdf" onChange={(e) => setDocFile(e.target.files?.[0] ?? null)} />
                <Button type="submit">Upload</Button>
              </div>
            </form>
          </Card>

          <Card title="Broadcast Announcement">
            <form onSubmit={handleSendAnnouncement} style={{ display: 'grid', gap: '10px' }}>
              <input className="kairo-input" placeholder="Announcement Title" value={announceTitle} onChange={(e) => setAnnounceTitle(e.target.value)} required />
              <textarea className="kairo-textarea" rows={2} placeholder="Message to students & faculty..." value={announceMsg} onChange={(e) => setAnnounceMsg(e.target.value)} required />
              <div>
                <Button type="submit">Send Notification</Button>
              </div>
            </form>
          </Card>

          <Card title="Seat Bookings Management">
            <div style={{ display: 'grid', gap: '8px' }}>
              {bookings.map((b) => (
                <div key={b.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '10px 12px', border: '1px solid var(--border)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '13.5px' }}>
                    <strong>{b.id}</strong> · {b.seatLabel} · {b.userName} · {b.date} {b.startTime}–{b.endTime} ({b.status})
                  </span>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {b.status === 'confirmed' && (
                      <>
                        <Button size="sm" variant="primary" onClick={() => updateBookingStatus(b, 'checked-in')}>
                          Check In
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            setConfirmAction({
                              title: 'Cancel Seat Booking?',
                              message: `Cancel reservation ${b.id} for ${b.userName}?`,
                              onConfirm: () => updateBookingStatus(b, 'cancelled'),
                            })
                          }
                        >
                          Cancel Booking
                        </Button>
                      </>
                    )}
                    {b.status === 'checked-in' && (
                      <Button size="sm" variant="secondary" onClick={() => updateBookingStatus(b, 'completed')}>
                        Mark Completed
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'csv' && (
        <Card title="CSV Importer & Validator" subtitle="Import books.csv, copies.csv, loans.csv, or documents.csv with row-level error reports">
          <div style={{ display: 'grid', gap: '12px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
              <select className="kairo-select" style={{ width: 'auto' }} value={csvTarget} onChange={(e) => setCsvTarget(e.target.value as typeof csvTarget)}>
                <option value="books">books.csv</option>
                <option value="copies">copies.csv</option>
                <option value="loans">loans.csv</option>
                <option value="documents">documents.csv</option>
              </select>
              <label className="kairo-btn kairo-btn-secondary kairo-btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Choose CSV File
                <input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files?.[0]?.text().then(setCsvText)} style={{ display: 'none' }} />
              </label>
              <Button size="sm" onClick={handleImportCsv}>Validate &amp; Import</Button>
            </div>
            <textarea className="kairo-textarea" rows={6} placeholder="Paste CSV content..." value={csvText} onChange={(e) => setCsvText(e.target.value)} />
            {importReport.length > 0 && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--info-soft)', color: 'var(--info)', fontSize: '13px' }}>
                {importReport.map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Edit Book Modal */}
      <Modal
        open={Boolean(editingBook)}
        onClose={() => setEditingBook(null)}
        title={`Edit Book — ${editingBook?.id ?? ''}`}
      >
        {editingBook && (
          <form onSubmit={handleSaveBookEdit} style={{ display: 'grid', gap: '12px' }}>
            <input
              className="kairo-input"
              placeholder="Title"
              value={editingBook.title}
              onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })}
              required
            />
            <input
              className="kairo-input"
              placeholder="Primary Author"
              value={editingBook.author}
              onChange={(e) => setEditingBook({ ...editingBook, author: e.target.value })}
              required
            />
            <div className="kairo-grid kairo-grid-3">
              <select
                className="kairo-select"
                value={editingBook.branch}
                onChange={(e) => setEditingBook({ ...editingBook, branch: e.target.value })}
              >
                {['CSE', 'CSM', 'IT', 'ECE', 'EEE', 'ME', 'All Branches'].map((br) => (
                  <option key={br} value={br}>{br}</option>
                ))}
              </select>
              <select
                className="kairo-select"
                value={editingBook.rackId}
                onChange={(e) => setEditingBook({ ...editingBook, rackId: e.target.value })}
              >
                {['RACK-A1', 'RACK-A2', 'RACK-B1', 'RACK-B2', 'RACK-C1', 'RACK-C2', 'RACK-R1', 'RACK-R2'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <select
                className="kairo-select"
                value={editingBook.shelf}
                onChange={(e) => setEditingBook({ ...editingBook, shelf: e.target.value })}
              >
                <option value="S1">Shelf S1</option>
                <option value="S2">Shelf S2</option>
                <option value="S3">Shelf S3</option>
              </select>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <Button type="button" variant="ghost" onClick={() => setEditingBook(null)}>Cancel</Button>
              <Button type="submit">Save Changes</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* OTP Verification Modal */}
      <Modal
        open={Boolean(verifyingJob)}
        onClose={() => setVerifyingJob(null)}
        title={`Verify Student OTP — ${verifyingJob?.id ?? ''}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setVerifyingJob(null)}>Cancel</Button>
            <Button onClick={handleVerifyOtpAndPrint}>Verify &amp; Start Printing</Button>
          </>
        }
      >
        <div style={{ display: 'grid', gap: '10px' }}>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)' }}>
            Enter the 6-digit OTP presented by <strong>{verifyingJob?.userName}</strong> for{' '}
            <strong>{verifyingJob?.fileName}</strong>. No print job is released before OTP verification.
          </p>
          <input
            className="kairo-input"
            placeholder="6-digit OTP"
            value={otpInput}
            onChange={(e) => {
              setOtpInput(e.target.value);
              setOtpError('');
            }}
          />
          {otpError && <div style={{ fontSize: '13px', color: 'var(--danger)' }}>{otpError}</div>}
        </div>
      </Modal>

      {/* Destructive Action Confirmation Modal */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction?.title ?? ''}
        footer={
          confirmAction && (
            <>
              <Button variant="ghost" onClick={() => setConfirmAction(null)}>Cancel</Button>
              <Button
                variant="danger"
                onClick={async () => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await fn();
                }}
              >
                Confirm
              </Button>
            </>
          )
        }
      >
        <p style={{ margin: 0, fontSize: '14px' }}>{confirmAction?.message}</p>
      </Modal>
    </div>
  );
};
