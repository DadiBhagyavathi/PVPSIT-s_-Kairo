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
  PvpsitPortalData,
  ReadingListItem,
  ResearchWorkspaceItem,
  StaffMember,
  StudySeat,
  User,
  NationalLibraryData,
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
    email: 'faculty@kairo.demo',
    password: 'Faculty123',
    label: 'Faculty Demo Account',
    user: {
      id: 'USR-FAC-01',
      name: 'Dr. Kavitha Rao',
      email: 'faculty@kairo.demo',
      role: 'faculty',
      branch: 'CSE',
      semester: 'Faculty',
      memberCode: 'PVP-FAC-14',
      avatarInitials: 'KR',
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

export const CAMPUS_MEMBERS: Array<Pick<User, 'id' | 'name' | 'branch' | 'role' | 'memberCode'>> = [
  { id: 'USR-STU-01', name: 'Aarav Sharma', branch: 'CSE', role: 'student', memberCode: '22501A0542' },
  { id: 'USR-STU-02', name: 'Zoya Khan', branch: 'CSM', role: 'student', memberCode: '22501A4218' },
  { id: 'USR-FAC-01', name: 'Dr. Kavitha Rao', branch: 'CSE', role: 'faculty', memberCode: 'PVP-FAC-14' },
  { id: 'USR-STF-01', name: 'Muthyala Venkata Sekhar', branch: 'Central Library', role: 'staff', memberCode: 'PVP-LIB-01' },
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

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export const SEED_BOOKINGS: Booking[] = [
  {
    id: 'BKG-201',
    userId: 'USR-STU-01',
    userName: 'Aarav Sharma',
    seatId: 'SEAT-R1',
    seatLabel: 'Reading Desk R1',
    zone: 'Reading Section',
    date: TODAY_ISO,
    startTime: '14:00',
    endTime: '16:00',
    status: 'confirmed',
    createdAt: `${TODAY_ISO}T08:15:00Z`,
  },
  {
    id: 'BKG-203',
    userId: 'USR-STU-02',
    userName: 'Zoya Khan',
    seatId: 'SEAT-D2',
    seatLabel: 'Digital Lab Terminal D2',
    zone: 'Digital Library Zone',
    date: TODAY_ISO,
    startTime: '14:00',
    endTime: '16:00',
    status: 'checked-in',
    createdAt: `${TODAY_ISO}T09:00:00Z`,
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
    createdAt: `${TODAY_ISO}T09:10:00Z`,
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
    createdAt: `${TODAY_ISO}T08:30:00Z`,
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
    createdAt: `${TODAY_ISO}T09:40:00Z`,
  },
];

export const SEED_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'NTF-1',
    userId: 'USR-STU-01',
    title: 'Overdue Loan Alert (Sample)',
    message: 'Designing Data-Intensive Applications (Sample) was due 2026-12-02. Please return at Help Desk.',
    category: 'overdue',
    createdAt: `${TODAY_ISO}T07:00:00Z`,
    actionPath: '/dashboard',
    dedupKey: `overdue-LN-502-${TODAY_ISO}`,
  },
  {
    id: 'NTF-2',
    userId: 'USR-STU-01',
    title: 'E-Print Awaiting OTP Verification',
    message: 'cs301-dp-notes-sample.pdf is paid. Show OTP 482910 at the E-Print desk to release.',
    category: 'eprint',
    createdAt: `${TODAY_ISO}T09:15:00Z`,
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
    shift: 'Afternoon (14:00-20:00)',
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

export const SEED_PVPSIT_PORTAL_BASELINE: PvpsitPortalData = {
  id: 'pvpsit-central-library',
  institution: 'Prasad V. Potluri Siddhartha Institute of Technology (PVPSIT)',
  portalUrl: 'https://www.pvpsiddhartha.ac.in/department_library.html',
  lms: 'LIBSYS10 LMS (Web OPAC & Barcode System)',
  classification: 'Dewey Decimal Classification (21st Edition) · Open Access System',
  membership: 'DELNET (1,21,08,793 records across 2,196 libraries)',
  source: 'baseline-cache',
  about: [
    'The Central Library at Prasad V. Potluri Siddhartha Institute of Technology supports undergraduate, postgraduate, and research programs across engineering, management, and applied sciences.',
    'Equipped with LIBSYS10 Library Management Software, Web OPAC search, barcode circulation, Digital Library Lab, NPTEL local archive, and DELNET inter-library loan services.',
  ],
  holdings: [
    { label: 'Total Volumes', value: '62,450+' },
    { label: 'Unique Titles', value: '14,820+' },
    { label: 'Print Journals & Magazines', value: '125+' },
    { label: 'e-Journals Access', value: 'IEEE, Elsevier, ASCE, ASME' },
    { label: 'NPTEL Video Courses', value: '511 Courses' },
    { label: 'Digital Library Terminals', value: '36 Systems' },
    { label: 'Reading Hall Capacity', value: '240 Seats' },
    { label: 'Classification System', value: 'DDC 21st Ed.' },
  ],
  timings: [
    { label: 'Monday – Saturday (Working Days)', value: '08:00 AM – 08:00 PM' },
    { label: 'Circulation / Issue & Return', value: '08:30 AM – 05:30 PM' },
    { label: 'Digital Library & E-Resources', value: '08:30 AM – 06:30 PM' },
    { label: 'Examination Extended Hours', value: '08:00 AM – 10:00 PM' },
  ],
  eResources: ['IEEE (ASPP)', 'ELSEVIER', 'ASCE', 'ASME', 'DELNET', 'NPTEL', 'INFLIBNET – NLIST'],
  officialDocuments: [
    {
      id: 'PVP-DOC-01',
      title: 'PVPSIT Central Library Complete Information',
      url: 'https://www.pvpsiddhartha.ac.in/library/Library-CompleteInfo.pdf',
      category: 'official-form',
    },
    {
      id: 'PVP-DOC-02',
      title: 'PVPSIT Central Library Rules & Regulations',
      url: 'https://www.pvpsiddhartha.ac.in/library/libraryrules.pdf',
      category: 'official-form',
    },
  ],
  staff: SEED_STAFF,
  syncedAt: new Date().toISOString(),
};

export const SEED_RESEARCH_WORKSPACE: ResearchWorkspaceItem[] = [];

export const SEED_NATIONAL_LIBRARY_BASELINE: NationalLibraryData = {
  id: 'national-library-of-india',
  institution: 'National Library of India',
  ministry: 'Ministry of Culture, Government of India',
  portalUrl: 'https://nationallibrary.gov.in/',
  opacUrl: 'https://nationallibraryopac.nvli.in',
  remoteAccessUrl: 'https://nationallibrary.knimbus.com/',
  indianCultureUrl: 'https://indianculture.gov.in/MoCorganization/national-library',
  location: 'Belvedere Estate, Alipore, Kolkata, West Bengal – 700027',
  about: [
    'The National Library of India, Belvedere, Kolkata is the largest library in the country and serves as a permanent repository of all printed material produced in India under the Delivery of Books and Newspapers (Public Libraries) Act, 1954.',
    'Researchers, faculty, and students can search the NVLI National Library OPAC, access digitized rare manuscripts via Indian Culture, and explore subscribed online & foreign journals through Remote Access (Knimbus).',
  ],
  timings: [
    { label: 'Bhasha Bhavan & General Reading Rooms (Mon–Fri)', value: '08:00 AM – 08:00 PM' },
    { label: 'Reading Rooms (Sat, Sun & Holidays)', value: '09:30 AM – 06:00 PM' },
    { label: 'Specialized Divisions (Rare Books, Maps, Sci & Tech)', value: '10:00 AM – 05:00 PM (Mon–Fri)' },
    { label: 'Closed Holidays', value: '26 Jan, 15 Aug, 2 Oct' },
  ],
  collections: [
    'English & Foreign Languages Division',
    'Indian Vernacular Languages (18+ Scheduled Languages)',
    'Science & Technology Division',
    'Rare Books & Manuscripts',
    'Asutosh Collection',
    'Maps & Foreign Official Documents',
  ],
  eResources: [
    { title: 'Library Catalogue (NVLI OPAC)', url: 'https://nationallibraryopac.nvli.in', category: 'OPAC' },
    { title: 'Remote Access E-Resources (Knimbus)', url: 'https://nationallibrary.knimbus.com/', category: 'Remote Access' },
    { title: 'Digitized Books', url: 'https://nationallibrary.gov.in/home/digital_books', category: 'Digital Portal' },
    { title: 'Digitized Documents of National Library', url: 'https://indianculture.gov.in/MoCorganization/national-library', category: 'Digital Portal' },
    { title: 'Open Educational Resources', url: 'https://nationallibrary.gov.in/home/open_educational_resources', category: 'Digital Portal' },
    { title: 'Online Journals List', url: 'https://nationallibrary.gov.in/files/contents/online_journals_2022.pdf', category: 'Official PDF' },
  ],
  notices: [
    {
      title: 'Request for submitting proposals for Renewal of e-Journals and e-Database',
      url: 'https://nationallibrary.gov.in/',
    },
  ],
  syncedAt: new Date().toISOString(),
};
