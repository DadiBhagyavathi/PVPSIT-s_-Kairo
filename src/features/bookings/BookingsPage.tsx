import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Info, Users, XCircle } from 'lucide-react';
import { Badge, Button, Card, Table, TableColumn, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { kairoDataStore } from '@/services/dataStore';
import { Booking, StudySeat } from '@/types';
import { todayIso } from '@/utils/date';

const TIME_SLOTS = [
  { start: '08:00', end: '10:00' },
  { start: '10:00', end: '12:00' },
  { start: '12:00', end: '14:00' },
  { start: '14:00', end: '16:00' },
  { start: '16:00', end: '18:00' },
  { start: '18:00', end: '20:00' },
];

export function canReserveSeat(
  bookings: Booking[],
  userId: string,
  seatId: string,
  date: string,
  startTime: string
): { allowed: boolean; reason?: string } {
  const activeInSlot = bookings.filter(
    (b) => b.date === date && b.startTime === startTime && b.status !== 'cancelled'
  );
  if (activeInSlot.some((b) => b.seatId === seatId)) {
    return { allowed: false, reason: 'This seat is already booked for the selected date and slot.' };
  }
  if (activeInSlot.some((b) => b.userId === userId)) {
    return { allowed: false, reason: 'One seat per student per slot: you already hold a booking in this slot.' };
  }
  return { allowed: true };
}

export const BookingsPage: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useToast();

  const [seats, setSeats] = useState<StudySeat[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [date, setDate] = useState(todayIso());
  const [slotIdx, setSlotIdx] = useState(3);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  const activeSlot = TIME_SLOTS[slotIdx];

  useEffect(() => {
    Promise.all([kairoDataStore.operations.getSeats(), kairoDataStore.operations.getBookings()]).then(
      ([sp, bk]) => {
        setSeats(sp);
        setBookings(bk);
      }
    );
  }, []);

  const occupiedSeatIds = useMemo(
    () =>
      new Set(
        bookings
          .filter(
            (b) =>
              b.date === date &&
              b.startTime === activeSlot.start &&
              b.status !== 'cancelled'
          )
          .map((b) => b.seatId)
      ),
    [bookings, date, activeSlot.start]
  );

  const handleBook = async (seat: StudySeat) => {
    if (!user) return;
    const check = canReserveSeat(bookings, user.id, seat.id, date, activeSlot.start);
    if (!check.allowed) {
      notify(check.reason!, 'warning');
      return;
    }

    const newBooking: Booking = {
      id: `BKG-${Date.now().toString().slice(-4)}`,
      userId: user.id,
      userName: user.name,
      seatId: seat.id,
      seatLabel: seat.label,
      zone: seat.zone,
      date,
      startTime: activeSlot.start,
      endTime: activeSlot.end,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };
    const next = [newBooking, ...bookings];
    setBookings(next);
    await kairoDataStore.operations.saveBookings(next);

    const notifs = await kairoDataStore.operations.getNotifications();
    await kairoDataStore.operations.saveNotifications([
      {
        id: `NTF-${Date.now()}`,
        userId: user.id,
        title: 'Seat Reservation Confirmed',
        message: `${seat.label} (${newBooking.id}) reserved for ${date} ${activeSlot.start}–${activeSlot.end}.`,
        category: 'booking',
        createdAt: new Date().toISOString(),
        actionPath: '/bookings',
      },
      ...notifs,
    ]);

    notify(`Reserved ${seat.label} (${newBooking.id}).`, 'success');
  };

  const handleCancel = async (bookingId: string) => {
    const next = bookings.map((b) =>
      b.id === bookingId ? { ...b, status: 'cancelled' as const } : b
    );
    setBookings(next);
    await kairoDataStore.operations.saveBookings(next);
    notify(`Cancelled booking ${bookingId}.`, 'info');
  };

  const today = todayIso();
  const displayedBookings = useMemo(() => {
    const mine = bookings.filter((b) => user?.role === 'staff' || b.userId === user?.id);
    if (tab === 'upcoming') {
      return mine.filter((b) => b.date >= today && b.status !== 'completed' && b.status !== 'cancelled');
    }
    return mine.filter((b) => b.date < today || b.status === 'completed' || b.status === 'cancelled');
  }, [bookings, tab, today, user]);

  const columns: TableColumn<Booking>[] = [
    { key: 'id', header: 'Booking ID', sortValue: (b) => b.id, render: (b) => <Badge tone="primary">{b.id}</Badge> },
    {
      key: 'seat',
      header: 'Seat & Zone',
      render: (b) => (
        <div>
          <strong>{b.seatLabel}</strong>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{b.zone}</div>
        </div>
      ),
    },
    { key: 'when', header: 'Date & Slot', sortValue: (b) => b.date, render: (b) => `${b.date} · ${b.startTime}–${b.endTime}` },
    {
      key: 'status',
      header: 'Status',
      render: (b) => (
        <Badge tone={b.status === 'confirmed' ? 'success' : b.status === 'cancelled' ? 'neutral' : 'info'}>
          {b.status}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (b) =>
        b.status === 'confirmed' ? (
          <Button size="sm" variant="ghost" onClick={() => handleCancel(b.id)}>
            <XCircle size={14} /> Cancel
          </Button>
        ) : (
          <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>—</span>
        ),
    },
  ];

  return (
    <div>
      <div className="kairo-page-header">
        <div>
          <h1 className="kairo-page-title">Seat Pre-Booking</h1>
          <p className="kairo-page-subtitle">
            Reserve reading desks, digital terminals, and reference carrels (1 seat per student per slot).
          </p>
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 14px',
          borderRadius: '10px',
          background: 'var(--warning-soft)',
          color: 'var(--warning)',
          fontSize: '12.5px',
          marginBottom: '16px',
        }}
      >
        <Info size={15} />
        <span>No occupancy sensors are connected — seat availability reflects pre-bookings only.</span>
      </div>

      <Card style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'end' }}>
          <label style={{ display: 'grid', gap: '5px', minWidth: '170px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600 }}>Date</span>
            <input type="date" className="kairo-input" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label style={{ display: 'grid', gap: '5px', minWidth: '190px' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600 }}>Time Slot</span>
            <select
              className="kairo-select"
              value={slotIdx}
              onChange={(e) => setSlotIdx(Number(e.target.value))}
            >
              {TIME_SLOTS.map((s, idx) => (
                <option key={s.start} value={idx}>
                  {s.start} – {s.end}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Card>

      <Card title="Interactive Seat Map" subtitle={`Click an available seat to book ${date} (${activeSlot.start}–${activeSlot.end})`} style={{ marginBottom: '20px' }}>
        <div className="kairo-grid kairo-grid-4">
          {seats.map((seat) => {
            const occupied = occupiedSeatIds.has(seat.id);
            return (
              <div
                key={seat.id}
                style={{
                  padding: '14px',
                  borderRadius: '12px',
                  border: occupied ? '1px solid var(--danger)' : '1px solid var(--border)',
                  background: occupied ? 'var(--danger-soft)' : 'var(--surface)',
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Badge tone={occupied ? 'danger' : 'success'}>
                    {occupied ? 'Occupied' : 'Available'}
                  </Badge>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>{seat.id}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '14.5px' }}>{seat.label}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Users size={12} /> Cap {seat.capacity} · {seat.zone}
                </div>
                <Button
                  size="sm"
                  disabled={occupied}
                  onClick={() => handleBook(seat)}
                >
                  <CalendarClock size={14} /> {occupied ? 'Booked' : 'Book Seat'}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      <Card
        title="My Reservations"
        action={
          <div style={{ display: 'flex', gap: '6px' }}>
            <Button size="sm" variant={tab === 'upcoming' ? 'primary' : 'secondary'} onClick={() => setTab('upcoming')}>
              Upcoming
            </Button>
            <Button size="sm" variant={tab === 'past' ? 'primary' : 'secondary'} onClick={() => setTab('past')}>
              Past &amp; Cancelled
            </Button>
          </div>
        }
      >
        <Table columns={columns} data={displayedBookings} rowKey={(b) => b.id} emptyMessage="No reservations in this tab." />
      </Card>
    </div>
  );
};
