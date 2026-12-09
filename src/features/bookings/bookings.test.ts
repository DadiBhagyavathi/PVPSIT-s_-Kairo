import { describe, expect, it } from 'vitest';
import { canReserveSeat } from './BookingsPage';
import { Booking } from '@/types';

describe('Seat Pre-Booking Rules', () => {
  const existing: Booking[] = [
    {
      id: 'BKG-1',
      userId: 'USR-1',
      userName: 'Student 1',
      seatId: 'SEAT-R1',
      seatLabel: 'Reading Desk R1',
      zone: 'Reading Section',
      date: '2026-12-10',
      startTime: '14:00',
      endTime: '16:00',
      status: 'confirmed',
      createdAt: '2026-12-09T10:00:00Z',
    },
  ];

  it('prevents double booking of the same seat in the same slot', () => {
    const check = canReserveSeat(existing, 'USR-2', 'SEAT-R1', '2026-12-10', '14:00');
    expect(check.allowed).toBe(false);
  });

  it('enforces one seat per student per slot', () => {
    const check = canReserveSeat(existing, 'USR-1', 'SEAT-R2', '2026-12-10', '14:00');
    expect(check.allowed).toBe(false);
  });

  it('allows booking a free seat in a different slot or for a different student', () => {
    expect(canReserveSeat(existing, 'USR-2', 'SEAT-R2', '2026-12-10', '14:00').allowed).toBe(true);
    expect(canReserveSeat(existing, 'USR-1', 'SEAT-R2', '2026-12-10', '16:00').allowed).toBe(true);
  });
});
