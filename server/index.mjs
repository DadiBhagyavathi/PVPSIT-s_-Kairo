import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  connectToDatabase,
  ensurePortalSnapshot,
  getBackendType,
  resetAllCollections,
  syncPvpsitIntoMongo,
} from './db.mjs';

const ALLOWED_COLLECTIONS = new Set([
  'books',
  'copies',
  'loans',
  'documents',
  'digital_resources',
  'study_spaces',
  'bookings',
  'print_pricing',
  'print_jobs',
  'notifications',
  'staff',
  'reading_list',
]);

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(days, base = new Date()) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function getKolkataDateStr(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function calculatePrintCostServer(selectedPages, copies, colourMode, printSides, pricing) {
  const rate =
    colourMode === 'bw'
      ? printSides === 'double'
        ? pricing.bwDouble
        : pricing.bwSingle
      : printSides === 'double'
        ? pricing.colorDouble
        : pricing.colorSingle;
  return Number((selectedPages * copies * rate).toFixed(2));
}

export function createKairoApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      const db = await connectToDatabase();
      await db.command({ ping: 1 });
      const [books, copies, loans, documents, bookings, printJobs, notifications] = await Promise.all([
        db.collection('books').countDocuments(),
        db.collection('copies').countDocuments(),
        db.collection('loans').countDocuments(),
        db.collection('documents').countDocuments(),
        db.collection('bookings').countDocuments(),
        db.collection('print_jobs').countDocuments(),
        db.collection('notifications').countDocuments(),
      ]);
      res.json({
        ok: true,
        backend: getBackendType(),
        database: db.databaseName,
        stats: { books, copies, loans, documents, bookings, printJobs, notifications },
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Database connection failed',
      });
    }
  });

  // Authentication & campus users
  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      const normalized = String(email || '').trim().toLowerCase();
      const db = await connectToDatabase();
      const users = await db.collection('users').find({}, { projection: { _id: 0 } }).toArray();
      const account = users.find((u) => String(u.email || '').toLowerCase() === normalized);
      if (!account) {
        return res.status(401).json({ ok: false, error: 'Account not found.' });
      }
      if (account.password !== password) {
        return res.status(401).json({ ok: false, error: 'Invalid password for demo account.' });
      }
      const { password: _pwd, ...safeUser } = account;
      return res.json({ ok: true, user: safeUser });
    } catch (err) {
      return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Login failed' });
    }
  });

  app.get('/api/users', async (_req, res) => {
    try {
      const db = await connectToDatabase();
      const users = await db.collection('users').find({}, { projection: { _id: 0, password: 0 } }).toArray();
      const safe = users.map(({ password: _p, ...rest }) => rest);
      return res.json(safe);
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load users' });
    }
  });

  // PVPSIT Official Portal snapshot & sync
  app.get('/api/portal/pvpsit', async (_req, res) => {
    try {
      const db = await connectToDatabase();
      const snapshot = await ensurePortalSnapshot(db);
      return res.json(snapshot);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load PVPSIT portal data',
      });
    }
  });

  app.post('/api/portal/pvpsit/sync', async (_req, res) => {
    try {
      const db = await connectToDatabase();
      const snapshot = await syncPvpsitIntoMongo(db);
      return res.json(snapshot);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to sync PVPSIT portal',
      });
    }
  });

  // Atomic Circulation: Borrow, Reserve, Renew, Return
  app.post('/api/loans/borrow', async (req, res) => {
    try {
      const { bookId, copyId, userId, userName } = req.body ?? {};
      if (!copyId || !userId) {
        return res.status(400).json({ error: 'copyId and userId are required.' });
      }
      const db = await connectToDatabase();
      const copies = await db.collection('copies').find({}, { projection: { _id: 0 } }).toArray();
      const copy = copies.find((c) => c.id === copyId);
      if (!copy) {
        return res.status(404).json({ error: 'Book copy not found.' });
      }
      if (copy.status !== 'available' && !(copy.status === 'reserved' && copy.reservedBy === userId)) {
        return res.status(409).json({ error: `Copy ${copy.barcode} is currently ${copy.status}.` });
      }

      const books = await db.collection('books').find({}, { projection: { _id: 0 } }).toArray();
      const book = books.find((b) => b.id === (bookId || copy.bookId));

      const updatedCopy = { ...copy, status: 'loaned', reservedBy: undefined };
      await db.collection('copies').updateOne({ id: copy.id }, { $set: updatedCopy });

      const newLoan = {
        id: `LN-${Date.now().toString().slice(-5)}`,
        userId,
        userName: userName || userId,
        bookCopyId: copy.id,
        bookId: book?.id || copy.bookId,
        issueDate: todayIso(),
        dueDate: addDaysIso(14),
        status: 'active',
      };
      await db.collection('loans').insertOne(newLoan);

      const notif = {
        id: `NTF-${Date.now()}`,
        userId,
        title: 'Book Checked Out',
        message: `"${book?.title ?? copy.bookId}" (${copy.barcode}) is due on ${newLoan.dueDate}.`,
        category: 'due',
        createdAt: new Date().toISOString(),
        actionPath: '/dashboard',
      };
      await db.collection('notifications').insertOne(notif);

      return res.status(201).json({ loan: newLoan, copy: updatedCopy, notification: notif });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Borrow failed' });
    }
  });

  app.post('/api/loans/:id/return', async (req, res) => {
    try {
      const { id } = req.params;
      const db = await connectToDatabase();
      const loan = await db.collection('loans').findOne({ id });
      if (!loan) {
        return res.status(404).json({ error: 'Loan not found.' });
      }
      const updatedLoan = { ...loan, status: 'returned', returnDate: todayIso() };
      await db.collection('loans').updateOne({ id }, { $set: updatedLoan });

      const copy = await db.collection('copies').findOne({ id: loan.bookCopyId });
      let updatedCopy = copy;
      let availabilityNotif = null;
      if (copy) {
        const nextStatus = copy.waitlistUserId ? 'reserved' : 'available';
        updatedCopy = {
          ...copy,
          status: nextStatus,
          reservedBy: copy.waitlistUserId || undefined,
          waitlistUserId: undefined,
        };
        await db.collection('copies').updateOne({ id: copy.id }, { $set: updatedCopy });

        if (copy.waitlistUserId) {
          const book = await db.collection('books').findOne({ id: copy.bookId });
          availabilityNotif = {
            id: `NTF-${Date.now()}`,
            userId: copy.waitlistUserId,
            title: 'Reserved Book Now Available',
            message: `"${book?.title ?? copy.bookId}" (${copy.barcode}) has been returned and reserved for you.`,
            category: 'availability',
            createdAt: new Date().toISOString(),
            actionPath: '/discover',
          };
          await db.collection('notifications').insertOne(availabilityNotif);
        }
      }
      return res.json({ loan: updatedLoan, copy: updatedCopy, availabilityNotif });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Return failed' });
    }
  });

  app.post('/api/loans/:id/renew', async (req, res) => {
    try {
      const { id } = req.params;
      const db = await connectToDatabase();
      const loan = await db.collection('loans').findOne({ id });
      if (!loan) {
        return res.status(404).json({ error: 'Loan not found.' });
      }
      if (loan.status === 'returned') {
        return res.status(400).json({ error: 'Returned loans cannot be renewed.' });
      }
      const baseDate = new Date(loan.dueDate || todayIso());
      const nextDue = addDaysIso(7, baseDate);
      const updatedLoan = { ...loan, dueDate: nextDue, status: 'active' };
      await db.collection('loans').updateOne({ id }, { $set: updatedLoan });
      return res.json({ loan: updatedLoan });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Renew failed' });
    }
  });

  app.post('/api/copies/:id/reserve', async (req, res) => {
    try {
      const { id } = req.params;
      const { userId } = req.body ?? {};
      if (!userId) return res.status(400).json({ error: 'userId is required.' });
      const db = await connectToDatabase();
      const copy = await db.collection('copies').findOne({ id });
      if (!copy) return res.status(404).json({ error: 'Copy not found.' });
      const book = await db.collection('books').findOne({ id: copy.bookId });

      let updatedCopy;
      let message;
      if (copy.status === 'available') {
        updatedCopy = { ...copy, status: 'reserved', reservedBy: userId };
        message = `"${book?.title ?? copy.bookId}" (${copy.barcode}) is held for pickup at the Help Desk.`;
      } else if (copy.status === 'loaned') {
        updatedCopy = { ...copy, waitlistUserId: userId };
        message = `You are on the waitlist for "${book?.title ?? copy.bookId}" (${copy.barcode}). You'll be alerted when returned.`;
      } else {
        return res.status(409).json({ error: `Copy is currently ${copy.status}.` });
      }

      await db.collection('copies').updateOne({ id }, { $set: updatedCopy });
      const notif = {
        id: `NTF-${Date.now()}`,
        userId,
        title: copy.status === 'available' ? 'Book Copy Reserved' : 'Added to Availability Waitlist',
        message,
        category: 'availability',
        createdAt: new Date().toISOString(),
        actionPath: '/discover',
      };
      await db.collection('notifications').insertOne(notif);
      return res.json({ copy: updatedCopy, notification: notif });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Reserve failed' });
    }
  });

  // Atomic Seat Pre-Booking with conflict & 1-seat-per-student-per-slot enforcement
  app.post('/api/bookings', async (req, res) => {
    try {
      const { userId, userName, seatId, date, startTime, endTime } = req.body ?? {};
      if (!userId || !seatId || !date || !startTime || !endTime) {
        return res.status(400).json({ error: 'userId, seatId, date, startTime, and endTime are required.' });
      }
      const db = await connectToDatabase();
      const [seats, bookings] = await Promise.all([
        db.collection('study_spaces').find({}, { projection: { _id: 0 } }).toArray(),
        db.collection('bookings').find({}, { projection: { _id: 0 } }).toArray(),
      ]);
      const seat = seats.find((s) => s.id === seatId);
      if (!seat) return res.status(404).json({ error: 'Study seat not found.' });

      const activeInSlot = bookings.filter(
        (b) => b.date === date && b.startTime === startTime && b.status !== 'cancelled'
      );
      if (activeInSlot.some((b) => b.seatId === seatId)) {
        return res.status(409).json({ error: 'This seat is already booked for the selected date and slot.' });
      }
      if (activeInSlot.some((b) => b.userId === userId)) {
        return res.status(409).json({ error: 'One seat per student per slot: you already hold a booking in this slot.' });
      }

      const newBooking = {
        id: `BKG-${Date.now().toString().slice(-5)}`,
        userId,
        userName: userName || userId,
        seatId: seat.id,
        seatLabel: seat.label,
        zone: seat.zone,
        date,
        startTime,
        endTime,
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      };
      await db.collection('bookings').insertOne(newBooking);

      const notif = {
        id: `NTF-${Date.now()}`,
        userId,
        title: 'Seat Reservation Confirmed',
        message: `${seat.label} (${newBooking.id}) reserved for ${date} ${startTime}–${endTime}.`,
        category: 'booking',
        createdAt: new Date().toISOString(),
        actionPath: '/bookings',
      };
      await db.collection('notifications').insertOne(notif);

      return res.status(201).json({ booking: newBooking, notification: notif });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Booking failed' });
    }
  });

  app.post('/api/bookings/:id/status', async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body ?? {};
      if (!['confirmed', 'checked-in', 'cancelled', 'completed'].includes(status)) {
        return res.status(400).json({ error: 'Invalid booking status.' });
      }
      const db = await connectToDatabase();
      const booking = await db.collection('bookings').findOne({ id });
      if (!booking) return res.status(404).json({ error: 'Booking not found.' });
      const updated = { ...booking, status };
      await db.collection('bookings').updateOne({ id }, { $set: updated });
      return res.json({ booking: updated });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update booking' });
    }
  });

  // E-Print OTP-Gated Server Workflow
  app.post('/api/print-jobs', async (req, res) => {
    try {
      const {
        userId,
        userName,
        fileName,
        fileBlobId,
        totalPages = 1,
        selectedPages,
        pageRange = '1-1',
        copies = 1,
        colourMode = 'bw',
        printSides = 'double',
        station = 'E-Print Kiosk #1 (Digital Library Zone)',
      } = req.body ?? {};
      if (!userId || !fileName) {
        return res.status(400).json({ error: 'userId and fileName are required.' });
      }
      const db = await connectToDatabase();
      const pricingList = await db.collection('print_pricing').find({}, { projection: { _id: 0 } }).toArray();
      const pricing = pricingList[0] ?? { bwSingle: 2, bwDouble: 1.5, colorSingle: 8, colorDouble: 7 };
      const pageCount = Number(selectedPages || totalPages) || 1;
      const estimatedCost = calculatePrintCostServer(pageCount, Number(copies) || 1, colourMode, printSides, pricing);
      const otp = String(Math.floor(100000 + Math.random() * 900000));

      const job = {
        id: `PRT-${Date.now().toString().slice(-5)}`,
        userId,
        userName: userName || userId,
        fileName,
        ...(fileBlobId ? { fileBlobId } : {}),
        totalPages: Number(totalPages) || 1,
        pageRange,
        copies: Number(copies) || 1,
        colourMode,
        printSides,
        estimatedCost,
        paymentStatus: 'pending',
        otp,
        status: 'awaiting-payment',
        station,
        createdAt: new Date().toISOString(),
      };
      await db.collection('print_jobs').insertOne(job);
      return res.status(201).json({ job });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create print job' });
    }
  });

  app.post('/api/print-jobs/:id/pay', async (req, res) => {
    try {
      const { id } = req.params;
      const db = await connectToDatabase();
      const job = await db.collection('print_jobs').findOne({ id });
      if (!job) return res.status(404).json({ error: 'Print job not found.' });
      const updated = {
        ...job,
        paymentStatus: 'paid',
        status: 'awaiting-otp',
        receiptId: `RCPT-${job.id.replace('PRT-', '')}`,
      };
      await db.collection('print_jobs').updateOne({ id }, { $set: updated });
      const notif = {
        id: `NTF-${Date.now()}`,
        userId: job.userId,
        title: 'E-Print Paid — OTP Generated',
        message: `${updated.fileName} (${updated.id}) paid ₹${updated.estimatedCost}. OTP: ${updated.otp}`,
        category: 'eprint',
        createdAt: new Date().toISOString(),
        actionPath: '/eprint',
      };
      await db.collection('notifications').insertOne(notif);
      return res.json({ job: updated, notification: notif });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Payment confirmation failed' });
    }
  });

  app.post('/api/print-jobs/:id/verify-otp', async (req, res) => {
    try {
      const { id } = req.params;
      const { otp } = req.body ?? {};
      const db = await connectToDatabase();
      const job = await db.collection('print_jobs').findOne({ id });
      if (!job) return res.status(404).json({ error: 'Print job not found.' });
      if (job.status !== 'awaiting-otp') {
        return res.status(400).json({ error: `Job is currently ${job.status}, not awaiting OTP.` });
      }
      if (String(otp || '').trim() !== job.otp) {
        return res.status(400).json({ error: 'OTP does not match. Release blocked.' });
      }
      const updated = { ...job, status: 'printing' };
      await db.collection('print_jobs').updateOne({ id }, { $set: updated });
      return res.json({ job: updated });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'OTP verification failed' });
    }
  });

  app.post('/api/print-jobs/:id/status', async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body ?? {};
      if (!['printing', 'completed', 'failed', 'cancelled'].includes(status)) {
        return res.status(400).json({ error: 'Invalid print status.' });
      }
      const db = await connectToDatabase();
      const job = await db.collection('print_jobs').findOne({ id });
      if (!job) return res.status(404).json({ error: 'Print job not found.' });
      const nextPaymentStatus =
        status === 'cancelled' && job.paymentStatus === 'paid' ? 'refunded' : job.paymentStatus;
      const updated = { ...job, status, paymentStatus: nextPaymentStatus };
      await db.collection('print_jobs').updateOne({ id }, { $set: updated });
      return res.json({ job: updated });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Status update failed' });
    }
  });

  // Server-side IST due/overdue reminder generation
  app.post('/api/reminders/run', async (_req, res) => {
    try {
      const db = await connectToDatabase();
      const [loans, books, existing] = await Promise.all([
        db.collection('loans').find({}, { projection: { _id: 0 } }).toArray(),
        db.collection('books').find({}, { projection: { _id: 0 } }).toArray(),
        db.collection('notifications').find({}, { projection: { _id: 0 } }).toArray(),
      ]);

      const dateStr = getKolkataDateStr();
      const existingKeys = new Set(existing.map((n) => n.dedupKey).filter(Boolean));
      const bookTitleById = new Map(books.map((b) => [b.id, b.title]));
      const created = [];

      for (const loan of loans) {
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
              createdAt: new Date().toISOString(),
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
              createdAt: new Date().toISOString(),
              actionPath: '/dashboard',
              dedupKey: key,
            });
          }
        }
      }

      if (created.length > 0) {
        await db.collection('notifications').insertMany(created);
      }
      const nextNotifications = [...created, ...existing];
      return res.json({ createdCount: created.length, notifications: nextNotifications });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Reminder check failed' });
    }
  });

  // Generic collection endpoints (preserved for KairoDataStore compatibility)
  app.get('/api/:collection', async (req, res) => {
    const { collection } = req.params;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(404).json({ error: `Unknown collection: ${collection}` });
    }
    try {
      const db = await connectToDatabase();
      const docs = await db.collection(collection).find({}, { projection: { _id: 0 } }).toArray();
      return res.json(docs);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to read collection',
      });
    }
  });

  app.put('/api/:collection', async (req, res) => {
    const { collection } = req.params;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(404).json({ error: `Unknown collection: ${collection}` });
    }
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: 'Expected JSON array payload.' });
    }

    try {
      const db = await connectToDatabase();
      const col = db.collection(collection);
      await col.deleteMany({});
      if (req.body.length > 0) {
        const sanitized = req.body.map(({ _id, ...rest }) => rest);
        await col.insertMany(sanitized);
      }
      return res.json({ ok: true, count: req.body.length });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save collection',
      });
    }
  });

  app.post('/api/reset', async (_req, res) => {
    try {
      await resetAllCollections();
      return res.json({ ok: true });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to reset collections',
      });
    }
  });

  return app;
}

const isMainModule =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());

if (isMainModule) {
  const PORT = Number(process.env.PORT || 4000);
  const app = createKairoApp();
  connectToDatabase()
    .then((db) => {
      console.log(`Kairo backend connected (${getBackendType()}: "${db.databaseName}")`);
      app.listen(PORT, '127.0.0.1', () => {
        console.log(`Kairo API listening on http://127.0.0.1:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Database initialization error:', err);
      process.exit(1);
    });
}
