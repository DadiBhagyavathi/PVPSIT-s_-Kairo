import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASELINE_PVPSIT_PORTAL_DATA } from './pvpsitPortal.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_INPUT_DIR = path.resolve(__dirname, '../data-input');

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function readCsvRecords(fileName) {
  const raw = fs.readFileSync(path.join(DATA_INPUT_DIR, fileName), 'utf8');
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = parseCsvLine(line);
    const rec = {};
    headers.forEach((h, i) => {
      rec[h] = vals[i] ?? '';
    });
    return rec;
  });
}

function splitMulti(val) {
  return String(val || '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

const BRANCH_COLORS = {
  CSE: '#6d28d9',
  CSM: '#7c3aed',
  IT: '#2563eb',
  ECE: '#0f766e',
  EEE: '#d97706',
  ME: '#dc2626',
  'All Branches': '#1e293b',
};

const USER_NAMES = {
  'USR-STU-01': 'Aarav Sharma',
  'USR-STU-02': 'Zoya Khan',
  'USR-FAC-01': 'Dr. Kavitha Rao',
  'USR-STF-01': 'Muthyala Venkata Sekhar',
};

export function buildSeedCollections() {
  const today = new Date().toISOString().slice(0, 10);

  const users = [
    {
      id: 'USR-STU-01',
      name: 'Aarav Sharma',
      email: 'student@kairo.demo',
      password: 'Student123',
      role: 'student',
      branch: 'CSE',
      semester: '6',
      memberCode: '22501A0542',
      avatarInitials: 'AS',
    },
    {
      id: 'USR-STU-02',
      name: 'Zoya Khan',
      email: 'zoya@kairo.demo',
      password: 'Student123',
      role: 'student',
      branch: 'CSM',
      semester: '6',
      memberCode: '22501A4218',
      avatarInitials: 'ZK',
    },
    {
      id: 'USR-FAC-01',
      name: 'Dr. Kavitha Rao',
      email: 'faculty@kairo.demo',
      password: 'Faculty123',
      role: 'faculty',
      branch: 'CSE',
      semester: 'Faculty',
      memberCode: 'PVP-FAC-14',
      avatarInitials: 'KR',
    },
    {
      id: 'USR-STF-01',
      name: 'Muthyala Venkata Sekhar',
      email: 'staff@kairo.demo',
      password: 'Staff123',
      role: 'staff',
      branch: 'Central Library',
      semester: 'Staff',
      memberCode: 'PVP-LIB-01',
      avatarInitials: 'MS',
    },
  ];

  const copies = readCsvRecords('copies.csv').map((r) => ({
    id: r.copyId || r.id,
    bookId: r.bookId,
    barcode: r.barcode,
    locationId: `LOC-F${Number(r.floor) || 1}-${r.rack || 'RACK-A1'}-${r.shelf || 'S1'}`,
    floor: Number(r.floor) || 1,
    section: r.section || 'Central Stacks',
    rack: r.rack || 'RACK-A1',
    shelf: r.shelf || 'S1',
    status: r.status || 'available',
  }));

  const firstCopyByBook = new Map();
  copies.forEach((c) => {
    if (!firstCopyByBook.has(c.bookId)) firstCopyByBook.set(c.bookId, c);
  });

  const books = readCsvRecords('books.csv').map((r) => {
    const id = r.bookId || r.id;
    const authors = splitMulti(r.author || r.authors || 'Unknown Author');
    const branch = r.branch || r.department || 'General';
    const subject = r.subject || r.category || 'Core';
    const copy = firstCopyByBook.get(id);
    return {
      id,
      title: r.title,
      author: authors[0] || 'Unknown Author',
      authors,
      isbn: r.isbn || 'N/A',
      edition: r.edition || 'Standard Edition',
      category: r.category || 'Core Textbook',
      subject,
      branch,
      semester: r.semester || 'All',
      ddc: r.ddc || '004',
      year: Number(r.year || r.publishedYear) || 2024,
      archived: false,
      rackId: copy?.rack || 'RACK-A1',
      shelf: copy?.shelf || 'S1',
      coverColor: BRANCH_COLORS[branch] || '#6d28d9',
      rating: 4.7,
      tags: [branch.toLowerCase(), subject.toLowerCase()],
    };
  });

  const copyToBook = new Map();
  copies.forEach((c) => copyToBook.set(c.id, c.bookId));

  const loans = readCsvRecords('loans.csv').map((r) => {
    const returnDate = r.returnDate || r.returnedAt || undefined;
    const dueDate = r.dueDate || r.dueAt || '';
    let status = 'active';
    if (returnDate) status = 'returned';
    else if (dueDate && dueDate < today) status = 'overdue';

    const copyId = r.copyId || r.bookCopyId;
    return {
      id: r.loanId || r.id,
      userId: r.userId,
      userName: USER_NAMES[r.userId] || r.userId,
      bookCopyId: copyId,
      bookId: copyToBook.get(copyId) || '',
      issueDate: r.issueDate || r.borrowedAt || '',
      dueDate,
      ...(returnDate ? { returnDate } : {}),
      status,
    };
  });

  const documents = readCsvRecords('documents.csv').map((r, idx) => {
    const fileName = r.fileName || r.fileUrl;
    const fileUrl = fileName.startsWith('/') ? fileName : `/sample-files/${fileName}`;
    return {
      id: r.id || `DOC-${String(idx + 1).padStart(3, '0')}`,
      title: r.title,
      documentType: r.type || 'study-material',
      department: r.department || 'Central Library',
      branch: r.department || 'All Branches',
      semester: r.semester || 'All',
      subject: r.subject || 'General',
      academicYear: r.academicYear || '2026-27',
      fileName: fileName.split('/').pop() || fileName,
      fileUrl,
      uploadedBy: 'Central Library (Sample)',
      uploadedAt: '2026-12-01',
      accessLevel: 'students',
      verified: true,
    };
  });

  const digital_resources = [
    {
      id: 'DR-01',
      title: 'IEEE (ASPP) Online Journals & Proceedings',
      resourceType: 'database',
      subject: 'CSE, ECE & EEE Engineering',
      branch: 'CSE',
      accessInstructions: 'Accessible via PVPSIT Campus Wi-Fi / Digital Library Lab terminals.',
      resourceUrl: 'https://www.pvpsiddhartha.ac.in/department_library.html',
      accessStatus: 'campus-subscription',
    },
    {
      id: 'DR-02',
      title: 'ELSEVIER Engineering & Computer Science',
      resourceType: 'ejournal',
      subject: 'Computer Science, AI & Core Engineering',
      branch: 'CSE',
      accessInstructions: 'Open from Central Library Digital Lab or via authenticated campus IP.',
      resourceUrl: 'https://www.pvpsiddhartha.ac.in/department_library.html',
      accessStatus: 'campus-subscription',
    },
    {
      id: 'DR-03',
      title: 'ASCE & ASME Engineering Journals',
      resourceType: 'ejournal',
      subject: 'Civil & Mechanical Engineering',
      branch: 'ME',
      accessInstructions: 'Available via PVPSIT campus subscription inside Central Library.',
      resourceUrl: 'https://www.pvpsiddhartha.ac.in/department_library.html',
      accessStatus: 'campus-subscription',
    },
    {
      id: 'DR-04',
      title: 'NPTEL Video Courses Archive (511 Courses)',
      resourceType: 'nptel',
      subject: 'GATE & B.Tech Core Lectures',
      branch: 'All Branches',
      accessInstructions: 'Local intranet server & open NPTEL portal available for all students.',
      resourceUrl: 'https://nptel.ac.in/',
      accessStatus: 'open',
    },
    {
      id: 'DR-05',
      title: 'DELNET – IESTC & Inter-Library Loan Network',
      resourceType: 'research',
      subject: 'Books, Periodicals, Theses & Dissertations',
      branch: 'All Branches',
      accessInstructions: 'Request DELNET search credentials at the Central Library Help Desk.',
      resourceUrl: 'https://www.pvpsiddhartha.ac.in/department_library.html',
      accessStatus: 'delnet',
    },
    {
      id: 'DR-06',
      title: 'INFLIBNET – NLIST e-Books & e-Journals (Sample Entry)',
      resourceType: 'ebook',
      subject: 'Sciences, Humanities & Reference',
      branch: 'All Branches',
      accessInstructions: 'Student login issued via Central Library Office Assistant.',
      resourceUrl: 'https://www.pvpsiddhartha.ac.in/department_library.html',
      accessStatus: 'campus-subscription',
    },
  ];

  const study_spaces = [
    { id: 'SEAT-R1', label: 'Reading Desk R1', zone: 'Reading Section', capacity: 1, quietLevel: 'silent', amenities: ['Power Outlet', 'Desk Lamp'], x: 75, y: 55 },
    { id: 'SEAT-R2', label: 'Reading Desk R2', zone: 'Reading Section', capacity: 1, quietLevel: 'silent', amenities: ['Power Outlet', 'Desk Lamp'], x: 155, y: 55 },
    { id: 'SEAT-R3', label: 'Reading Desk R3', zone: 'Reading Section', capacity: 1, quietLevel: 'silent', amenities: ['Power Outlet'], x: 235, y: 55 },
    { id: 'SEAT-R4', label: 'Group Study Table G1', zone: 'Reading Section', capacity: 4, quietLevel: 'collaborative', amenities: ['Whiteboard', 'Power Strip'], x: 335, y: 55 },
    { id: 'SEAT-D1', label: 'Digital Lab Terminal D1', zone: 'Digital Library Zone', capacity: 1, quietLevel: 'media', amenities: ['Desktop PC', 'IEEE/DELNET Access'], x: 640, y: 365 },
    { id: 'SEAT-D2', label: 'Digital Lab Terminal D2', zone: 'Digital Library Zone', capacity: 1, quietLevel: 'media', amenities: ['Desktop PC', 'NPTEL Intranet'], x: 750, y: 365 },
    { id: 'SEAT-REF1', label: 'Reference Carrel REF-1', zone: 'Reference Section', capacity: 1, quietLevel: 'silent', amenities: ['GATE/ESE Shelf Access'], x: 755, y: 205 },
    { id: 'SEAT-NP1', label: 'Newspaper Lounge N1', zone: 'Newspaper Section', capacity: 2, quietLevel: 'collaborative', amenities: ['Dailies & Periodicals'], x: 650, y: 55 },
  ];

  const bookings = [
    {
      id: 'BKG-201',
      userId: 'USR-STU-01',
      userName: 'Aarav Sharma',
      seatId: 'SEAT-R1',
      seatLabel: 'Reading Desk R1',
      zone: 'Reading Section',
      date: today,
      startTime: '14:00',
      endTime: '16:00',
      status: 'confirmed',
      createdAt: `${today}T08:15:00Z`,
    },
    {
      id: 'BKG-203',
      userId: 'USR-STU-02',
      userName: 'Zoya Khan',
      seatId: 'SEAT-D2',
      seatLabel: 'Digital Lab Terminal D2',
      zone: 'Digital Library Zone',
      date: today,
      startTime: '14:00',
      endTime: '16:00',
      status: 'checked-in',
      createdAt: `${today}T09:00:00Z`,
    },
    {
      id: 'BKG-202',
      userId: 'USR-STU-02',
      userName: 'Zoya Khan',
      seatId: 'SEAT-D1',
      seatLabel: 'Digital Lab Terminal D1',
      zone: 'Digital Library Zone',
      date: '2026-12-01',
      startTime: '10:00',
      endTime: '12:00',
      status: 'completed',
      createdAt: '2026-12-01T07:45:00Z',
    },
  ];

  const print_pricing = [{ bwSingle: 2, bwDouble: 1.5, colorSingle: 8, colorDouble: 7 }];

  const print_jobs = [
    {
      id: 'PRT-801',
      userId: 'USR-STU-01',
      userName: 'Aarav Sharma',
      fileName: 'cs301-dp-notes-sample.pdf',
      totalPages: 12,
      pageRange: '1-12',
      copies: 1,
      colourMode: 'bw',
      printSides: 'double',
      estimatedCost: 18,
      paymentStatus: 'paid',
      otp: '482910',
      status: 'awaiting-otp',
      station: 'E-Print Kiosk #1 (Digital Library Zone)',
      createdAt: `${today}T09:10:00Z`,
      receiptId: 'RCPT-801',
    },
    {
      id: 'PRT-802',
      userId: 'USR-STU-02',
      userName: 'Zoya Khan',
      fileName: 'ai402-ml-exam-2025.pdf',
      totalPages: 8,
      pageRange: '1-8',
      copies: 1,
      colourMode: 'bw',
      printSides: 'single',
      estimatedCost: 16,
      paymentStatus: 'paid',
      otp: '193847',
      status: 'completed',
      station: 'E-Print Kiosk #1 (Digital Library Zone)',
      createdAt: `${today}T08:30:00Z`,
      receiptId: 'RCPT-802',
    },
    {
      id: 'PRT-803',
      userId: 'USR-STU-01',
      userName: 'Aarav Sharma',
      fileName: 'os-kernel-lab-manual.pdf',
      totalPages: 6,
      pageRange: '1-6',
      copies: 1,
      colourMode: 'color',
      printSides: 'double',
      estimatedCost: 42,
      paymentStatus: 'pending',
      otp: '650214',
      status: 'awaiting-payment',
      station: 'E-Print Desk #2 (Help Desk)',
      createdAt: `${today}T09:40:00Z`,
    },
  ];

  const notifications = [
    {
      id: 'NTF-1',
      userId: 'USR-STU-01',
      title: 'Overdue Loan Alert (Sample)',
      message: 'Designing Data-Intensive Applications (Sample) was due 2026-12-02. Please return at Help Desk.',
      category: 'overdue',
      createdAt: `${today}T07:00:00Z`,
      actionPath: '/dashboard',
      dedupKey: `overdue-LN-502-${today}`,
    },
    {
      id: 'NTF-2',
      userId: 'USR-STU-01',
      title: 'E-Print Awaiting OTP Verification',
      message: 'cs301-dp-notes-sample.pdf is paid. Show OTP 482910 at the E-Print desk to release.',
      category: 'eprint',
      createdAt: `${today}T09:15:00Z`,
      actionPath: '/eprint',
    },
    {
      id: 'NTF-3',
      userId: 'USR-STU-01',
      title: 'New Question Paper Uploaded (Sample)',
      message: 'CS301 Algorithms Mid-Semester Paper (Sample) is available in the Academic Repository.',
      category: 'question-paper',
      createdAt: '2026-12-08T15:05:00Z',
      readAt: '2026-12-08T16:00:00Z',
      actionPath: '/academic-documents',
    },
  ];

  const staff = [...BASELINE_PVPSIT_PORTAL_DATA.staff];
  const reading_list = [
    { id: 'RL-1', userId: 'USR-STU-01', bookId: 'BK-005', addedAt: '2026-12-04', note: 'Core ML reference for Semester 6' },
    { id: 'RL-2', userId: 'USR-STU-01', bookId: 'BK-013', addedAt: '2026-12-06', note: 'GATE CSE preparation' },
  ];

  return {
    users,
    books,
    copies,
    loans,
    documents,
    digital_resources,
    study_spaces,
    bookings,
    print_pricing,
    print_jobs,
    notifications,
    staff,
    reading_list,
  };
}
