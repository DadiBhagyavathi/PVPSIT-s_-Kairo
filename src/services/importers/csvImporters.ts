import { AcademicDocument, Book, BookCopy, CopyStatus, DocumentKind, Loan, LoanStatus } from '@/types';
import { CsvParseResult, parseCsvRecords } from '@/utils/csv';

const VALID_COPY_STATUSES: CopyStatus[] = ['available', 'loaned', 'reserved', 'maintenance'];
const VALID_DOC_TYPES: DocumentKind[] = [
  'question-paper',
  'notice',
  'study-material',
  'newspaper-clipping',
  'department-document',
  'official-form',
];

function splitMulti(value: string): string[] {
  return value
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean);
}

const BRANCH_COLORS: Record<string, string> = {
  CSE: '#6d28d9',
  CSM: '#7c3aed',
  IT: '#2563eb',
  ECE: '#0f766e',
  EEE: '#d97706',
  ME: '#dc2626',
  'All Branches': '#1e293b',
};

export function importBooksCsv(raw: string): CsvParseResult<Book> {
  const { records } = parseCsvRecords(raw);
  const rows: Book[] = [];
  const errors: string[] = [];
  const seenIds = new Set<string>();

  records.forEach((rec, index) => {
    const rowNum = index + 2;
    const id = rec.bookId || rec.id;
    const authorRaw = rec.author || rec.authors || 'Unknown Author';
    const year = Number(rec.year || rec.publishedYear) || new Date().getFullYear();

    if (!id || !rec.title) {
      errors.push(`books.csv row ${rowNum}: missing required bookId or title.`);
      return;
    }
    if (seenIds.has(id)) {
      errors.push(`books.csv row ${rowNum}: duplicate bookId "${id}".`);
      return;
    }
    seenIds.add(id);

    const branch = rec.branch || rec.department || 'General';
    const subject = rec.subject || rec.category || 'Core';
    const authors = splitMulti(authorRaw);

    rows.push({
      id,
      title: rec.title,
      author: authors[0] ?? authorRaw,
      authors,
      isbn: rec.isbn || 'N/A',
      edition: rec.edition || 'Standard Edition',
      category: rec.category || 'Core Textbook',
      subject,
      branch,
      semester: rec.semester || 'All',
      ddc: rec.ddc || '004',
      year,
      archived: rec.archived === 'true',
      rackId: rec.rackId || (branch === 'ECE' || branch === 'EEE' ? 'RACK-C1' : 'RACK-A1'),
      shelf: rec.shelf || 'S1',
      coverColor: rec.coverColor || BRANCH_COLORS[branch] || '#6d28d9',
      rating: Math.min(5, Math.max(0, Number(rec.rating) || 4.7)),
      tags: splitMulti(rec.tags || `${branch};${subject}`).map((t) => t.toLowerCase()),
    });
  });

  return { rows, errors };
}

export function importCopiesCsv(raw: string, bookRackFallback?: Map<string, { rack: string; shelf: string }>): CsvParseResult<BookCopy> {
  const { records } = parseCsvRecords(raw);
  const rows: BookCopy[] = [];
  const errors: string[] = [];
  const seenIds = new Set<string>();

  records.forEach((rec, index) => {
    const rowNum = index + 2;
    const id = rec.copyId || rec.id;
    if (!id || !rec.bookId || !rec.barcode) {
      errors.push(`copies.csv row ${rowNum}: missing required copyId, bookId, or barcode.`);
      return;
    }
    if (seenIds.has(id)) {
      errors.push(`copies.csv row ${rowNum}: duplicate copyId "${id}".`);
      return;
    }
    seenIds.add(id);

    const status = VALID_COPY_STATUSES.includes(rec.status as CopyStatus)
      ? (rec.status as CopyStatus)
      : 'available';

    const fb = bookRackFallback?.get(rec.bookId);
    const floor = Number(rec.floor) || 1;
    const section = rec.section || 'Central Stacks';
    const rack = rec.rack || fb?.rack || 'RACK-A1';
    const shelf = rec.shelf || fb?.shelf || 'S1';

    rows.push({
      id,
      bookId: rec.bookId,
      barcode: rec.barcode,
      locationId: `LOC-F${floor}-${rack}-${shelf}`,
      floor,
      section,
      rack,
      shelf,
      status,
    });
  });

  return { rows, errors };
}

export function importLoansCsv(
  raw: string,
  copyToBook?: Map<string, string>,
  referenceDate = '2026-12-09'
): CsvParseResult<Loan> {
  const { records } = parseCsvRecords(raw);
  const rows: Loan[] = [];
  const errors: string[] = [];

  records.forEach((rec, index) => {
    const rowNum = index + 2;
    const id = rec.loanId || rec.id;
    const bookCopyId = rec.copyId || rec.bookCopyId;
    if (!id || !bookCopyId || !rec.userId) {
      errors.push(`loans.csv row ${rowNum}: missing required loanId, copyId, or userId.`);
      return;
    }

    const issueDate = rec.issueDate || rec.borrowedAt || '';
    const dueDate = rec.dueDate || rec.dueAt || '';
    const returnDate = rec.returnDate || rec.returnedAt || undefined;

    let status: LoanStatus = 'active';
    if (returnDate) {
      status = 'returned';
    } else if (dueDate && dueDate < referenceDate) {
      status = 'overdue';
    }

    rows.push({
      id,
      userId: rec.userId,
      userName: rec.userName || rec.userId,
      bookCopyId,
      bookId: rec.bookId || copyToBook?.get(bookCopyId) || '',
      issueDate,
      dueDate,
      returnDate,
      status,
    });
  });

  return { rows, errors };
}

export function importDocumentsCsv(raw: string): CsvParseResult<AcademicDocument> {
  const { records } = parseCsvRecords(raw);
  const rows: AcademicDocument[] = [];
  const errors: string[] = [];

  records.forEach((rec, index) => {
    const rowNum = index + 2;
    const fileName = rec.fileName || rec.fileUrl;
    if (!rec.title || !fileName) {
      errors.push(`documents.csv row ${rowNum}: missing required title or fileName.`);
      return;
    }

    const rawType = rec.type || rec.documentType || 'study-material';
    const documentType = VALID_DOC_TYPES.includes(rawType as DocumentKind)
      ? (rawType as DocumentKind)
      : 'study-material';

    const fileUrl = fileName.startsWith('/') || fileName.startsWith('http') ? fileName : `/sample-files/${fileName}`;

    rows.push({
      id: rec.id || `DOC-${String(index + 1).padStart(3, '0')}`,
      title: rec.title,
      documentType,
      department: rec.department || 'Central Library',
      branch: rec.branch || rec.department || 'All Branches',
      semester: rec.semester || 'All',
      subject: rec.subject || 'General',
      academicYear: rec.academicYear || rec.year || '2026-27',
      fileName: fileName.split('/').pop() || fileName,
      fileUrl,
      uploadedBy: rec.uploadedBy || rec.author || 'Central Library',
      uploadedAt: rec.uploadedAt || '2026-12-01',
      accessLevel: (rec.accessLevel as AcademicDocument['accessLevel']) || 'students',
      verified: rec.verified !== 'false',
    });
  });

  return { rows, errors };
}
