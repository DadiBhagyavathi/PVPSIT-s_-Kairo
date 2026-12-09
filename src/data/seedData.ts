import booksCsvRaw from '../../data-input/books.csv?raw';
import copiesCsvRaw from '../../data-input/copies.csv?raw';
import loansCsvRaw from '../../data-input/loans.csv?raw';
import documentsCsvRaw from '../../data-input/documents.csv?raw';
import {
  importBooksCsv,
  importCopiesCsv,
  importDocumentsCsv,
  importLoansCsv,
} from '@/services/importers';
import {
  AcademicDocument,
  Book,
  BookCopy,
  Booking,
  DigitalResource,
  Loan,
  NotificationItem,
  PrintJob,
  PrintPricingConfig,
  ReadingListItem,
  StaffMember,
  StudySeat,
  User,
} from '@/types';

export interface DemoAccountCredential {
  email: string;
  password: string;
  label: string;
  user: User;
}

export const DEMO_ACCOUNTS: DemoAccountCredential[] = [
  {
    email: 'student@kairo.demo',
    password: 'Student123',
    label: 'Student Demo Account',
    user: {
      id: 'USR-STU-01',
      name: 'Aarav Sharma',
      email: 'student@kairo.demo',
      role: 'student',
      branch: 'CSE',
      semester: '6',
      memberCode: '22501A0542',
      avatarInitials: 'AS',
    },
  },
  {
    email: 'staff@kairo.demo',
    password: 'Staff123',
    label: 'Library Staff Demo Account',
    user: {
      id: 'USR-STF-01',
      name: 'Muthyala Venkata Sekhar',
      email: 'staff@kairo.demo',
      role: 'staff',
      branch: 'Central Library',
      semester: 'Staff',
      memberCode: 'PVP-LIB-01',
      avatarInitials: 'MS',
    },
  },
];

const parsedBooks = importBooksCsv(booksCsvRaw);
const rackByBook = new Map<string, { rack: string; shelf: string }>();
parsedBooks.rows.forEach((b) => rackByBook.set(b.id, { rack: b.rackId, shelf: b.shelf }));

const parsedCopies = importCopiesCsv(copiesCsvRaw, rackByBook);
// Sync book rack/shelf from copy records when available
const firstCopyByBook = new Map<string, BookCopy>();
parsedCopies.rows.forEach((c) => {
  if (!firstCopyByBook.has(c.bookId)) firstCopyByBook.set(c.bookId, c);
});
parsedBooks.rows.forEach((b) => {
  const c = firstCopyByBook.get(b.id);
  if (c) {
    b.rackId = c.rack;
    b.shelf = c.shelf;
  }
});

const copyToBook = new Map<string, string>();
parsedCopies.rows.forEach((c) => copyToBook.set(c.id, c.bookId));

const parsedLoans = importLoansCsv(loansCsvRaw, copyToBook);
const parsedDocuments = importDocumentsCsv(documentsCsvRaw);

export const SEED_IMPORT_WARNINGS: string[] = [
  ...parsedBooks.errors,
  ...parsedCopies.errors,
  ...parsedLoans.errors,
  ...parsedDocuments.errors,
];

export const SEED_BOOKS: Book[] = parsedBooks.rows;
export const SEED_COPIES: BookCopy[] = parsedCopies.rows;
export const SEED_LOANS: Loan[] = parsedLoans.rows;
export const SEED_DOCUMENTS: AcademicDocument[] = parsedDocuments.rows;

export const SEED_DIGITAL_RESOURCES: DigitalResource[] = [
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

export const SEED_STUDY_SEATS: StudySeat[] = [
  { id: 'SEAT-R1', label: 'Reading Desk R1', zone: 'Reading Section', capacity: 1, quietLevel: 'silent', amenities: ['Power Outlet', 'Desk Lamp'], x: 75, y: 55 },
  { id: 'SEAT-R2', label: 'Reading Desk R2', zone: 'Reading Section', capacity: 1, quietLevel: 'silent', amenities: ['Power Outlet', 'Desk Lamp'], x: 155, y: 55 },
  { id: 'SEAT-R3', label: 'Reading Desk R3', zone: 'Reading Section', capacity: 1, quietLevel: 'silent', amenities: ['Power Outlet'], x: 235, y: 55 },
  { id: 'SEAT-R4', label: 'Group Study Table G1', zone: 'Reading Section', capacity: 4, quietLevel: 'collaborative', amenities: ['Whiteboard', 'Power Strip'], x: 335, y: 55 },
  { id: 'SEAT-D1', label: 'Digital Lab Terminal D1', zone: 'Digital Library Zone', capacity: 1, quietLevel: 'media', amenities: ['Desktop PC', 'IEEE/DELNET Access'], x: 640, y: 365 },
  { id: 'SEAT-D2', label: 'Digital Lab Terminal D2', zone: 'Digital Library Zone', capacity: 1, quietLevel: 'media', amenities: ['Desktop PC', 'NPTEL Intranet'], x: 750, y: 365 },
  { id: 'SEAT-REF1', label: 'Reference Carrel REF-1', zone: 'Reference Section', capacity: 1, quietLevel: 'silent', amenities: ['GATE/ESE Shelf Access'], x: 755, y: 205 },
  { id: 'SEAT-NP1', label: 'Newspaper Lounge N1', zone: 'Newspaper Section', capacity: 2, quietLevel: 'collaborative', amenities: ['Dailies & Periodicals'], x: 650, y: 55 },
];

export const SEED_BOOKINGS: Booking[] = [
  {
    id: 'BKG-201',
    userId: 'USR-STU-01',
    userName: 'Aarav Sharma',
    seatId: 'SEAT-R1',
    seatLabel: 'Reading Desk R1',
    zone: 'Reading Section',
    date: new Date().toISOString().slice(0, 10),
    startTime: '14:00',
    endTime: '16:00',
    status: 'confirmed',
    createdAt: '2026-12-09T08:15:00Z',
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

export const SEED_PRINT_PRICING: PrintPricingConfig = {
  bwSingle: 2,
  bwDouble: 1.5,
  colorSingle: 8,
  colorDouble: 7,
};

export const SEED_PRINT_JOBS: PrintJob[] = [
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
    createdAt: '2026-12-09T09:10:00Z',
    receiptId: 'RCPT-801',
  },
];

export const SEED_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'NTF-1',
    userId: 'USR-STU-01',
    title: 'Overdue Loan Alert (Sample)',
    message: 'Designing Data-Intensive Applications (Sample) was due 2026-12-02. Please return at Help Desk.',
    category: 'overdue',
    createdAt: '2026-12-09T07:00:00Z',
    actionPath: '/dashboard',
    dedupKey: 'overdue-LN-502-2026-12-09',
  },
  {
    id: 'NTF-2',
    userId: 'USR-STU-01',
    title: 'E-Print Awaiting OTP Verification',
    message: 'cs301-dp-notes-sample.pdf is paid. Show OTP 482910 at the E-Print desk to release.',
    category: 'eprint',
    createdAt: '2026-12-09T09:15:00Z',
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

export const SEED_STAFF: StaffMember[] = [
  {
    id: 'PVP-STF-01',
    name: 'Muthyala Venkata Sekhar',
    qualification: 'M.A. M.LIS., M.Phil. LMISTE, LMILA.',
    role: 'Asst.Librarian',
    shift: 'Morning (08:00-14:00)',
    desk: 'Central Library & LIBSYS10 Desk',
    status: 'on-duty',
    email: 'sekhar.library@pvpsiddhartha.ac.in',
    specialization: 'LIBSYS10 LMS & Reference',
    photoUrl: 'https://www.pvpsiddhartha.ac.in/library/sekhar.jpg',
  },
  {
    id: 'PVP-STF-02',
    name: 'Nandhigam Tanuja',
    qualification: 'M.A., M.Lisc.',
    role: 'Asst. Librarian',
    shift: 'Morning (08:00-14:00)',
    desk: 'Circulation & OPAC Desk',
    status: 'on-duty',
    email: 'tanuja.library@pvpsiddhartha.ac.in',
    specialization: 'Cataloging & DDC Classification',
    photoUrl: 'https://www.pvpsiddhartha.ac.in/library/tanuja.jpg',
  },
  {
    id: 'PVP-STF-03',
    name: 'Gogineni Neelima',
    qualification: 'M.A., M.Lisc.',
    role: 'Asst.Librarian',
    shift: 'Morning (08:00-14:00)',
    desk: 'Digital Library & Periodicals',
    status: 'on-duty',
    email: 'neelima.library@pvpsiddhartha.ac.in',
    specialization: 'e-Resources & Journals',
    photoUrl: 'https://www.pvpsiddhartha.ac.in/library/neelima.jpg',
  },
];

export const SEED_READING_LIST: ReadingListItem[] = [
  {
    id: 'RL-1',
    userId: 'USR-STU-01',
    bookId: 'BK-005',
    addedAt: '2026-12-04',
    note: 'Core ML reference for Semester 6',
  },
  {
    id: 'RL-2',
    userId: 'USR-STU-01',
    bookId: 'BK-013',
    addedAt: '2026-12-06',
    note: 'GATE CSE preparation',
  },
];
