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
  ResearchWorkspaceItem,
  StaffMember,
  StudySeat,
} from '@/types';

export interface CatalogRepository {
  getBooks(): Promise<Book[]>;
  saveBooks(books: Book[]): Promise<void>;
  getCopies(): Promise<BookCopy[]>;
  saveCopies(copies: BookCopy[]): Promise<void>;
  getLoans(): Promise<Loan[]>;
  saveLoans(loans: Loan[]): Promise<void>;
}

export interface DocumentRepository {
  getDocuments(): Promise<AcademicDocument[]>;
  saveDocuments(docs: AcademicDocument[]): Promise<void>;
  getDigitalResources(): Promise<DigitalResource[]>;
  saveDigitalResources(resources: DigitalResource[]): Promise<void>;
}

export interface OperationsRepository {
  getPrintJobs(): Promise<PrintJob[]>;
  savePrintJobs(jobs: PrintJob[]): Promise<void>;
  getPrintPricing(): Promise<PrintPricingConfig>;
  savePrintPricing(config: PrintPricingConfig): Promise<void>;
  getSeats(): Promise<StudySeat[]>;
  getBookings(): Promise<Booking[]>;
  saveBookings(bookings: Booking[]): Promise<void>;
  getNotifications(): Promise<NotificationItem[]>;
  saveNotifications(items: NotificationItem[]): Promise<void>;
  getStaff(): Promise<StaffMember[]>;
  saveStaff(staff: StaffMember[]): Promise<void>;
  getReadingList(): Promise<ReadingListItem[]>;
  saveReadingList(items: ReadingListItem[]): Promise<void>;
  getResearchWorkspace(): Promise<ResearchWorkspaceItem[]>;
  saveResearchWorkspace(items: ResearchWorkspaceItem[]): Promise<void>;
}

export interface KairoDataStore {
  catalog: CatalogRepository;
  documents: DocumentRepository;
  operations: OperationsRepository;
  resetAll(): Promise<void>;
}
