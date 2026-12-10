import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Info, LogOut, Users, XCircle } from 'lucide-react';
import { Badge, Button, Card, Table, TableColumn, useToast } from '@/components/common';
import { useAuth } from '@/features/authentication';
import { apiPost, isRemoteReady, kairoDataStore, localDataStore } from '@/services/dataStore';
import { Booking, BookingStatus, NotificationItem, StudySeat } from '@/types';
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

    try {
      if (await isRemoteReady()) {
        const res = await apiPost<{ booking: Booking; notification: NotificationItem }>('/api/bookings', {
          userId: user.id,
          userName: user.name,
          seatId: seat.id,
          date,
          startTime: activeSlot.start,
          endTime: activeSlot.end,
        });
        const next = [res.booking, ...bookings];
        setBookings(next);
        await localDataStore.operations.saveBookings(next);
        notify(`Reserved ${seat.label} (${res.booking.id}).`, 'success');
        return;
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Booking conflict.', 'warning');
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

  const handleStatusChange = async (bookingId: string, status: BookingStatus) => {
    let remoteUpdated = false;
    try {
      if (await isRemoteReady()) {
        await apiPost<{ booking: Booking }>(`/api/bookings/${bookingId}/status`, { status });
        remoteUpdated = true;
      }
    } catch {
      // Fallback to collection update
    }
    const next = bookings.map((b) =>
      b.id === bookingId ? { ...b, status } : b
    );
    setBookings(next);
    if (remoteUpdated) {
      await localDataStore.operations.saveBookings(next);
    } else {
      await kairoDataStore.operations.saveBookings(next);
    }
    notify(`Booking ${bookingId} marked ${status}.`, 'info');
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
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {b.zone} {user?.role === 'staff' ? `· ${b.userName}` : ''}
          </div>
        </div>
      ),
    },
    { key: 'when', header: 'Date & Slot', sortValue: (b) => b.date, render: (b) => `${b.date} · ${b.startTime}–${b.endTime}` },
    {
      key: 'status',
      header: 'Status',
      render: (b) => (
        <Badge
          tone={
            b.status === 'confirmed'
              ? 'success'
              : b.status === 'checked-in'
                ? 'primary'
                : b.status === 'cancelled'
                  ? 'neutral'
                  : 'info'
          }
        >
          {b.status}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (b) => (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {b.status === 'confirmed' && (
            <>
              <Button size="sm" variant="primary" onClick={() => handleStatusChange(b.id, 'checked-in')}>
                <CheckCircle2 size={14} /> Check In
              </Button>
              <Button size="sm" variant="ghost" onClick={() => handleStatusChange(b.id, 'cancelled')}>
                <XCircle size={14} /> Cancel
              </Button>
            </>
          )}
          {b.status === 'checked-in' && (
            <Button size="sm" variant="secondary" onClick={() => handleStatusChange(b.id, 'completed')}>
              <LogOut size={14} /> Release Seat
            </Button>
          )}
          {b.status !== 'confirmed' && b.status !== 'checked-in' && (
            <span style={{ fontSize: '12px', color: 'var(--text-subtle)' }}>—</span>
          )}
        </div>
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
                  <Badge tone="neutral">{seat.quietLevel}</Badge>
                </div>
                <div style={{ fontWeight: 700, fontSize: '14.5px' }}>{seat.label}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <Users size={12} /> Cap {seat.capacity} · {seat.zone}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {seat.amenities.map((am) => (
                    <span
                      key={am}
                      style={{
                        fontSize: '11px',
                        padding: '2px 6px',
                        borderRadius: '6px',
                        background: 'var(--surface-muted)',
                        color: 'var(--text-subtle)',
                      }}
                    >
                      {am}
                    </span>
                  ))}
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
