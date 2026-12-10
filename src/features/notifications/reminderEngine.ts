import { Book, BookCopy, Loan, NotificationItem } from '@/types';

export function getKolkataDateAndHour(now = new Date()): { dateStr: string; hour: number } {
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    hour12: false,
  }).format(now);

  return { dateStr, hour: Number(hourStr) };
}

export function generateDueReminders(
  loans: Loan[],
  books: Book[],
  existing: NotificationItem[],
  now = new Date(),
  options?: { copies?: BookCopy[]; members?: Array<{ id: string; memberCode?: string }> }
): { nextNotifications: NotificationItem[]; createdCount: number } {
  const { dateStr } = getKolkataDateAndHour(now);
  const existingKeys = new Set(existing.map((n) => n.dedupKey).filter(Boolean));
  const bookTitleById = new Map(books.map((b) => [b.id, b.title]));
  const copyById = new Map((options?.copies ?? []).map((c) => [c.id, c]));
  const memberById = new Map((options?.members ?? []).map((m) => [m.id, m]));
  const created: NotificationItem[] = [];

  for (const loan of loans) {
    // Never generate reminders for returned books
    if (loan.status === 'returned' || Boolean(loan.returnDate)) continue;

    const title = bookTitleById.get(loan.bookId) ?? loan.bookId;
    const copy = copyById.get(loan.bookCopyId);
    const member = memberById.get(loan.userId);
    const idPrefix =
      member?.memberCode || copy?.barcode
        ? `[Reg: ${member?.memberCode ?? loan.userId} · Loan ${loan.id} · Book ID ${copy?.barcode ?? loan.bookCopyId}] `
        : '';

    if (loan.dueDate === dateStr) {
      const key = `due-${loan.id}-${dateStr}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        created.push({
          id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: loan.userId,
          title: 'Book Due Today (07:00 IST Reminder)',
          message: `${idPrefix}"${title}" is due today (${loan.dueDate}). Please return or renew at the Central Library Help Desk.`,
          category: 'due',
          createdAt: now.toISOString(),
          actionPath: '/dashboard',
          dedupKey: key,
        });
      }
    } else if (loan.dueDate && loan.dueDate < dateStr) {
      const key = `overdue-${loan.id}-${dateStr}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        created.push({
          id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: loan.userId,
          title: 'Overdue Book Reminder (07:00 IST)',
          message: `${idPrefix}"${title}" was due on ${loan.dueDate}. Please return it promptly to avoid late fees.`,
          category: 'overdue',
          createdAt: now.toISOString(),
          actionPath: '/dashboard',
          dedupKey: key,
        });
      }
    }
  }

  return {
    nextNotifications: [...created, ...existing],
    createdCount: created.length,
  };
}

export function generateQuickReminderByIdentifier(params: {
  identifier: string;
  loans: Loan[];
  books: Book[];
  copies: BookCopy[];
  members: Array<{ id: string; memberCode?: string; email?: string }>;
  existing: NotificationItem[];
  now?: Date;
}): { nextNotifications: NotificationItem[]; createdCount: number; matchedCount: number } {
  const { identifier, loans, books, copies, members, existing, now = new Date() } = params;
  const q = identifier.trim().toLowerCase();
  if (!q) {
    return { nextNotifications: existing, createdCount: 0, matchedCount: 0 };
  }

  const { dateStr } = getKolkataDateAndHour(now);
  const bookById = new Map(books.map((b) => [b.id, b]));
  const copyById = new Map(copies.map((c) => [c.id, c]));
  const memberById = new Map(members.map((m) => [m.id, m]));

  const matchedMember = members.find(
    (m) =>
      m.id.toLowerCase() === q ||
      String(m.memberCode || '').toLowerCase() === q ||
      String(m.email || '').toLowerCase() === q
  );

  const openLoans = loans.filter((l) => l.status !== 'returned' && !l.returnDate);
  const matchedLoans = openLoans.filter((l) => {
    const copy = copyById.get(l.bookCopyId);
    if (matchedMember && l.userId === matchedMember.id) return true;
    if (l.id.toLowerCase() === q) return true;
    if (l.bookCopyId.toLowerCase() === q) return true;
    if (l.bookId.toLowerCase() === q) return true;
    if (copy && copy.barcode.toLowerCase() === q) return true;
    return false;
  });

  if (matchedLoans.length === 0) {
    return { nextNotifications: existing, createdCount: 0, matchedCount: 0 };
  }

  const created: NotificationItem[] = matchedLoans.map((loan) => {
    const book = bookById.get(loan.bookId);
    const copy = copyById.get(loan.bookCopyId);
    const borrower = memberById.get(loan.userId);
    const regNo = borrower?.memberCode || loan.userId;
    const copyLabel = copy?.barcode ? `${copy.barcode} (${loan.bookCopyId})` : loan.bookCopyId;
    const isOverdue = Boolean(loan.dueDate && loan.dueDate < dateStr);
    const isDueToday = loan.dueDate === dateStr;
    const istStamp =
      now.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }) + ' IST';
    const urgency = isOverdue
      ? 'OVERDUE — Return Immediately'
      : isDueToday
        ? 'DUE TODAY — Return Before 08:00 PM IST'
        : `Due on ${loan.dueDate}`;

    return {
      id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: loan.userId,
      title: `Quick Due Reminder (${urgency})`,
      message: `Reg No: ${regNo} | Loan ID: ${loan.id} | Book ID: ${copyLabel} — "${book?.title ?? loan.bookId}" is ${isOverdue ? `overdue since ${loan.dueDate}` : `due on ${loan.dueDate}`} (Sent ${istStamp}).`,
      category: isOverdue ? 'overdue' : 'due',
      createdAt: now.toISOString(),
      actionPath: '/dashboard',
    };
  });

  return {
    nextNotifications: [...created, ...existing],
    createdCount: created.length,
    matchedCount: matchedLoans.length,
  };
}
