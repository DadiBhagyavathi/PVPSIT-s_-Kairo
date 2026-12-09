import { describe, expect, it } from 'vitest';
import { generateDueReminders } from './reminderEngine';
import { Book, Loan } from '@/types';

describe('07:00 IST Loan Reminders', () => {
  const books: Book[] = [
    {
      id: 'BK-1',
      title: 'Algorithms',
      author: 'Cormen',
      authors: ['Cormen'],
      isbn: '1',
      edition: '4th',
      category: 'Core',
      subject: 'Algo',
      branch: 'CSE',
      semester: '3',
      ddc: '005',
      year: 2022,
      archived: false,
      rackId: 'RACK-A1',
      shelf: 'S1',
      coverColor: '#000',
      rating: 4.8,
      tags: [],
    },
  ];

  const loans: Loan[] = [
    { id: 'LN-DUE', userId: 'U1', userName: 'A', bookCopyId: 'C1', bookId: 'BK-1', issueDate: '2026-12-01', dueDate: '2026-12-09', status: 'active' },
    { id: 'LN-OVER', userId: 'U1', userName: 'A', bookCopyId: 'C2', bookId: 'BK-1', issueDate: '2026-11-20', dueDate: '2026-12-02', status: 'overdue' },
    { id: 'LN-RET', userId: 'U1', userName: 'A', bookCopyId: 'C3', bookId: 'BK-1', issueDate: '2026-11-01', dueDate: '2026-11-10', returnDate: '2026-11-09', status: 'returned' },
  ];

  it('creates due and overdue reminders without duplicates and skips returned books', () => {
    const now = new Date('2026-12-09T02:00:00Z'); // 07:30 Asia/Kolkata on 2026-12-09
    const first = generateDueReminders(loans, books, [], now);
    expect(first.createdCount).toBe(2);
    expect(first.nextNotifications.some((n) => n.dedupKey?.includes('LN-RET'))).toBe(false);

    // Running again on the same day creates zero duplicates
    const second = generateDueReminders(loans, books, first.nextNotifications, now);
    expect(second.createdCount).toBe(0);
  });
});
