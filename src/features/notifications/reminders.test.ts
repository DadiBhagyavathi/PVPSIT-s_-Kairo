import { describe, expect, it } from 'vitest';
import { generateDueReminders, generateQuickReminderByIdentifier } from './reminderEngine';
import { Book, BookCopy, Loan } from '@/types';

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

  it('creates quick due-book reminders by student registration number or loan ID', () => {
    const copies: BookCopy[] = [
      { id: 'C1', bookId: 'BK-1', barcode: 'PVP-CSE-1001', locationId: 'LOC-1', floor: 1, section: 'A', rack: 'RACK-A1', shelf: 'S1', status: 'loaned' },
      { id: 'C2', bookId: 'BK-1', barcode: 'PVP-CSE-1002', locationId: 'LOC-1', floor: 1, section: 'A', rack: 'RACK-A1', shelf: 'S1', status: 'loaned' },
    ];
    const members = [{ id: 'U1', memberCode: '22501A0542' }];
    const resByReg = generateQuickReminderByIdentifier({
      identifier: '22501A0542',
      loans,
      books,
      copies,
      members,
      existing: [],
      now: new Date('2026-12-09T02:00:00Z'),
    });
    expect(resByReg.createdCount).toBe(2);
    expect(resByReg.nextNotifications[0].message).toContain('Reg No: 22501A0542');
    expect(resByReg.nextNotifications[0].message).toContain('Loan ID:');

    const resByLoan = generateQuickReminderByIdentifier({
      identifier: 'LN-OVER',
      loans,
      books,
      copies,
      members,
      existing: [],
      now: new Date('2026-12-09T02:00:00Z'),
    });
    expect(resByLoan.createdCount).toBe(1);
    expect(resByLoan.nextNotifications[0].message).toContain('PVP-CSE-1002');
  });
});
