import { Book, Loan, NotificationItem } from '@/types';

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
  now = new Date()
): { nextNotifications: NotificationItem[]; createdCount: number } {
  const { dateStr } = getKolkataDateAndHour(now);
  const existingKeys = new Set(existing.map((n) => n.dedupKey).filter(Boolean));
  const bookTitleById = new Map(books.map((b) => [b.id, b.title]));
  const created: NotificationItem[] = [];

  for (const loan of loans) {
    // Never generate reminders for returned books
    if (loan.status === 'returned' || Boolean(loan.returnDate)) continue;

    const title = bookTitleById.get(loan.bookId) ?? loan.bookId;

    if (loan.dueDate === dateStr) {
      const key = `due-${loan.id}-${dateStr}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        created.push({
          id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: loan.userId,
          title: 'Book Due Today (07:00 IST Reminder)',
          message: `"${title}" is due today (${loan.dueDate}). Please return or renew at the Central Library Help Desk.`,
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
          message: `"${title}" was due on ${loan.dueDate}. Please return it promptly to avoid late fees.`,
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
