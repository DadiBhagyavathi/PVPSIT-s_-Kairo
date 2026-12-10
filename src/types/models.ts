export type UserRole = 'student' | 'faculty' | 'staff';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branch: string;
  semester: string;
  memberCode: string;
  avatarInitials: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  authors: string[];
  isbn: string;
  edition: string;
  category: string;
  subject: string;
  branch: string;
  semester: string;
  ddc: string;
  year: number;
  archived: boolean;
  rackId: string;
  shelf: string;
  coverColor: string;
  rating: number;
  tags: string[];
}

export interface LibraryLocation {
  id: string;
  floor: number;
  section: string;
  rack: string;
  shelf: string;
  mapPosition: { x: number; y: number };
}

export type CopyStatus = 'available' | 'loaned' | 'reserved' | 'maintenance';

export interface BookCopy {
  id: string;
  bookId: string;
  barcode: string;
  locationId: string;
  floor: number;
  section: string;
  rack: string;
  shelf: string;
  status: CopyStatus;
  reservedBy?: string;
  waitlistUserId?: string;
}

export type LoanStatus = 'active' | 'overdue' | 'returned';

export interface Loan {
  id: string;
  userId: string;
  userName: string;
  bookCopyId: string;
  bookId: string;
  issueDate: string;
  dueDate: string;
  returnDate?: string;
  status: LoanStatus;
}

export type NotificationCategory =
  | 'due'
  | 'overdue'
  | 'question-paper'
  | 'document'
  | 'announcement'
  | 'eprint'
  | 'booking'
  | 'availability'
  | 'exam-alert';

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  createdAt: string;
  readAt?: string;
  actionPath?: string;
  dedupKey?: string;
}

export type PrintStatus =
  | 'awaiting-payment'
  | 'awaiting-otp'
  | 'printing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface PrintPricingConfig {
  bwSingle: number;
  bwDouble: number;
  colorSingle: number;
  colorDouble: number;
}

export interface PrintJob {
  id: string;
  userId: string;
  userName: string;
  fileName: string;
  fileBlobId?: string;
  totalPages: number;
  pageRange: string;
  copies: number;
  colourMode: 'bw' | 'color';
  printSides: 'single' | 'double';
  estimatedCost: number;
  paymentStatus: 'pending' | 'paid' | 'refunded';
  otp: string;
  status: PrintStatus;
  station: string;
  createdAt: string;
  receiptId?: string;
}

export type DocumentKind =
  | 'question-paper'
  | 'notice'
  | 'study-material'
  | 'newspaper-clipping'
  | 'department-document'
  | 'official-form';

export interface AcademicDocument {
  id: string;
  title: string;
  documentType: DocumentKind;
  department: string;
  branch: string;
  semester: string;
  subject: string;
  academicYear: string;
  fileName: string;
  fileUrl: string;
  fileBlobId?: string;
  uploadedBy: string;
  uploadedAt: string;
  accessLevel: 'public' | 'students' | 'faculty';
  verified: boolean;
}

export interface DigitalResource {
  id: string;
  title: string;
  resourceType: 'ebook' | 'ejournal' | 'nptel' | 'database' | 'research';
  subject: string;
  branch: string;
  accessInstructions: string;
  resourceUrl: string;
  accessStatus: 'open' | 'campus-subscription' | 'delnet';
}

export interface StudySeat {
  id: string;
  label: string;
  zone: string;
  capacity: number;
  quietLevel: 'silent' | 'collaborative' | 'media';
  amenities: string[];
  x: number;
  y: number;
}

export type BookingStatus = 'confirmed' | 'checked-in' | 'cancelled' | 'completed';

export interface Booking {
  id: string;
  userId: string;
  userName: string;
  seatId: string;
  seatLabel: string;
  zone: string;
  date: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  name: string;
  qualification?: string;
  role: string;
  shift: 'Morning (08:00-14:00)' | 'Afternoon (14:00-20:00)' | 'Evening (16:00-22:00)';
  desk: string;
  status: 'on-duty' | 'break' | 'off-duty';
  email: string;
  specialization: string;
  photoUrl?: string;
}

export interface ReadingListItem {
  id: string;
  userId: string;
  bookId: string;
  addedAt: string;
  note?: string;
}

export interface PvpsitHoldingMetric {
  label: string;
  value: string;
}

export interface PvpsitOfficialDocLink {
  id: string;
  title: string;
  url: string;
  category: DocumentKind;
}

export interface PvpsitPortalData {
  id: string;
  institution: string;
  portalUrl: string;
  lms: string;
  classification: string;
  membership: string;
  about: string[];
  holdings: PvpsitHoldingMetric[];
  timings: PvpsitHoldingMetric[];
  eResources: string[];
  officialDocuments: PvpsitOfficialDocLink[];
  logoUrl?: string;
  galleryUrls?: string[];
  source?: 'live-portal' | 'baseline-cache';
  staff: StaffMember[];
  syncedAt: string;
}

export interface NationalLibraryResourceLink {
  title: string;
  url: string;
  category: string;
}

export interface NationalLibraryNotice {
  title: string;
  url: string;
}

export interface NationalLibraryData {
  id: string;
  institution: string;
  ministry: string;
  portalUrl: string;
  opacUrl: string;
  remoteAccessUrl: string;
  indianCultureUrl: string;
  location: string;
  about: string[];
  timings: PvpsitHoldingMetric[];
  collections: string[];
  eResources: NationalLibraryResourceLink[];
  notices: NationalLibraryNotice[];
  syncedAt: string;
}

export interface ResearchPaper {
  id: string;
  title: string;
  authors: string[];
  publicationYear: number;
  journal: string;
  type: string;
  citedByCount: number;
  isOpenAccess: boolean;
  oaUrl: string;
  doi: string;
  abstractSnippet: string;
  concepts: string[];
  sourceApi: string;
}

export interface ResearchWorkspaceItem {
  id: string;
  userId: string;
  paper: ResearchPaper;
  note: string;
  savedAt: string;
}

export interface ExamPortalStatus {
  id: string;
  name: string;
  shortName: string;
  category: string;
  url: string;
  description: string;
  reachable: boolean;
  httpStatus: number;
  pageTitle: string;
  headlines: string[];
  error?: string;
  checkedAt: string;
}

export interface ExamBookRecommendation {
  examTag: string;
  bookTitle: string;
  author: string;
  rackNo: string;
  rackId: string;
  shelf: string;
  zone: string;
}

export interface UpcomingExamItem {
  id: string;
  title: string;
  authority: string;
  category: string;
  examDate: string;
  dateWindow: string;
  registrationStatus: string;
  portalId: string;
  portalUrl: string;
  summary: string;
  recommendedBooks?: ExamBookRecommendation[];
}

export interface ExamAlertsSnapshot {
  id: string;
  portals: ExamPortalStatus[];
  exams: UpcomingExamItem[];
  bookGuide?: ExamBookRecommendation[];
  syncedAt: string;
}

export interface VisualBranchNode {
  id: string;
  label: string;
  children: string[];
}

export interface VisualBarItem {
  label: string;
  value: number;
  unit: string;
}

export interface AcronymItem {
  acronym: string;
  expansion: string;
  kind: string;
  letters: Array<{ letter: string; term: string }>;
}

export interface VisualBundle {
  title: string;
  wordCount: number;
  mindMap: {
    root: string;
    branches: VisualBranchNode[];
  };
  treeDiagram: {
    root: string;
    branches: VisualBranchNode[];
  };
  barGraph: {
    mode: 'extracted-metrics' | 'concept-frequency';
    metricLabel: string;
    bars: VisualBarItem[];
  };
  acronyms: AcronymItem[];
  generatedAt: string;
}
