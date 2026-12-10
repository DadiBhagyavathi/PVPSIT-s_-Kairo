import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import {
  connectToDatabase,
  ensureExamAlertsSnapshot,
  ensureNationalLibrarySnapshot,
  ensurePortalSnapshot,
  getBackendType,
  resetAllCollections,
  syncExamAlertsIntoDb,
  syncNationalLibraryIntoDb,
  syncPvpsitIntoMongo,
  withDatabase,
} from './db.mjs';
import {
  askGeminiBookBot,
  getGeminiStatus,
  resolveGeminiApiKey,
} from './geminiBot.mjs';
import {
  createNapkinVisual,
  fetchNapkinVisualFile,
  getNapkinVisualStatus,
  resolveNapkinToken,
} from './napkinAi.mjs';
import { searchScholarlyWorks } from './researchPapers.mjs';
import { generateVisualBundle } from './visualStudio.mjs';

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
  'research_workspace',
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

function getKolkataDateTimeLabel(now = new Date()) {
  return (
    now.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }) + ' IST'
  );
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
      const payload = await withDatabase(async (db) => {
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
        return {
          ok: true,
          backend: getBackendType(),
          database: db.databaseName,
          stats: { books, copies, loans, documents, bookings, printJobs, notifications },
        };
      });
      res.json(payload);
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
      const users = await withDatabase((db) =>
        db.collection('users').find({}, { projection: { _id: 0 } }).toArray()
      );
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
      const users = await withDatabase((db) =>
        db.collection('users').find({}, { projection: { _id: 0, password: 0 } }).toArray()
      );
      const safe = users.map(({ password: _p, ...rest }) => rest);
      return res.json(safe);
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load users' });
    }
  });

  // PVPSIT Official Portal snapshot & sync
  app.get('/api/portal/pvpsit', async (_req, res) => {
    try {
      const snapshot = await withDatabase((db) => ensurePortalSnapshot(db));
      return res.json(snapshot);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load PVPSIT portal data',
      });
    }
  });

  app.post('/api/portal/pvpsit/sync', async (_req, res) => {
    try {
      const snapshot = await withDatabase((db) => syncPvpsitIntoMongo(db));
      return res.json(snapshot);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to sync PVPSIT portal',
      });
    }
  });

  // National Library of India Official Portal API (https://nationallibrary.gov.in/)
  app.get('/api/portal/national-library', async (_req, res) => {
    try {
      const snapshot = await withDatabase((db) => ensureNationalLibrarySnapshot(db));
      return res.json(snapshot);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load National Library portal data',
      });
    }
  });

  app.post('/api/portal/national-library/sync', async (_req, res) => {
    try {
      const snapshot = await withDatabase((db) => syncNationalLibraryIntoDb(db));
      return res.json(snapshot);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to sync National Library portal',
      });
    }
  });

  // Official Competitive, APPSC, NPTEL & GATE Exam Alerts APIs
  app.get('/api/exams/upcoming', async (_req, res) => {
    try {
      const snapshot = await withDatabase((db) => ensureExamAlertsSnapshot(db));
      return res.json(snapshot);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load upcoming exams',
      });
    }
  });

  app.post('/api/exams/sync', async (_req, res) => {
    try {
      const snapshot = await withDatabase((db) => syncExamAlertsIntoDb(db));
      return res.json(snapshot);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to sync official exam portals',
      });
    }
  });

  app.post('/api/exams/alert', async (req, res) => {
    try {
      const { userId = 'USR-STU-01', memberCode, examId, category } = req.body ?? {};
      return await withDatabase(async (db) => {
        const [snapshot, users, existing] = await Promise.all([
          ensureExamAlertsSnapshot(db),
          db.collection('users').find({}, { projection: { _id: 0, password: 0 } }).toArray(),
          db.collection('notifications').find({}, { projection: { _id: 0 } }).toArray(),
        ]);

        const targetUser = users.find((u) => u.id === userId);
        const regNo = memberCode || targetUser?.memberCode || userId;
        const dateStr = getKolkataDateStr();
        const istStamp = getKolkataDateTimeLabel();

        const targets = (snapshot.exams || []).filter((ex) => {
          if (examId) return ex.id === examId;
          if (category && category !== 'All') return ex.category === category;
          return true;
        });

        if (targets.length === 0) {
          return res.status(404).json({ error: 'No matching upcoming exams found.' });
        }

        const existingKeys = new Set(existing.map((n) => n.dedupKey).filter(Boolean));
        const created = [];

        for (const exam of targets) {
          const dedupKey = `exam-${exam.id}-${userId}-${dateStr}`;
          if (existingKeys.has(dedupKey)) continue;
          existingKeys.add(dedupKey);
          const firstBook = exam.recommendedBooks?.[0];
          const bookHint = firstBook
            ? ` | Read: ${firstBook.bookTitle} by ${firstBook.author} (${firstBook.rackNo}, Shelf ${firstBook.shelf})`
            : '';
          created.push({
            id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            userId,
            title: `Upcoming Exam Alert: ${exam.title}`,
            message: `[Reg: ${regNo} · ${exam.category}] Schedule: ${exam.dateWindow} (${exam.registrationStatus})${bookHint} · Official Portal: ${exam.portalUrl} (Alerted ${istStamp}).`,
            category: 'exam-alert',
            createdAt: new Date().toISOString(),
            actionPath: '/exam-alerts',
            dedupKey,
          });
        }

        if (created.length > 0) {
          await db.collection('notifications').insertMany(created);
        }

        return res.status(201).json({
          createdCount: created.length,
          notifications: [...created, ...existing],
        });
      });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create exam alerts',
      });
    }
  });

  // PDF/Text Visual Studio (Mind Map, Tree Diagram, Bar Graph, Acronyms) + Napkin AI API
  app.post('/api/visuals/generate', (req, res) => {
    try {
      const { text, title = '' } = req.body ?? {};
      if (!String(text || '').trim()) {
        return res.status(400).json({ error: 'Provide PDF text or study notes to generate visuals.' });
      }
      return res.json(generateVisualBundle(text, title));
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate visuals',
      });
    }
  });

  app.get('/api/napkin/status', (_req, res) => {
    res.json({
      configured: Boolean(resolveNapkinToken()),
      endpoint: 'https://api.napkin.ai/v1/visual',
    });
  });

  app.post('/api/napkin/visual', async (req, res) => {
    try {
      const { content, context, format = 'svg', language = 'en-US', styleId, apiKey } = req.body ?? {};
      if (!String(content || '').trim()) {
        return res.status(400).json({ error: 'content is required for Napkin AI visual generation.' });
      }
      const created = await createNapkinVisual({
        content,
        context,
        format,
        language,
        styleId,
        token: apiKey,
      });

      const requestId = created.id || created.request_id;
      if (!requestId) {
        return res.status(201).json(created);
      }

      // Poll briefly (up to ~6s) so quick diagrams return completed files immediately
      let latest = created;
      for (let attempt = 0; attempt < 4; attempt++) {
        if (latest.status === 'completed' || latest.status === 'failed') break;
        await new Promise((r) => setTimeout(r, 1500));
        latest = await getNapkinVisualStatus(requestId, apiKey).catch(() => latest);
      }

      return res.status(201).json(latest);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Napkin AI request failed';
      const statusCode = /not configured|missing/i.test(msg) ? 400 : 502;
      return res.status(statusCode).json({ error: msg });
    }
  });

  app.get('/api/napkin/visual/:requestId/status', async (req, res) => {
    try {
      const token = req.headers['x-napkin-key'];
      const data = await getNapkinVisualStatus(req.params.requestId, token);
      return res.json(data);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to poll Napkin AI status',
      });
    }
  });

  app.get('/api/napkin/visual/:requestId/file/:fileId', async (req, res) => {
    try {
      const token = req.headers['x-napkin-key'] || req.query.key;
      const { contentType, buffer } = await fetchNapkinVisualFile(
        req.params.requestId,
        req.params.fileId,
        token
      );
      res.setHeader('Content-Type', contentType);
      return res.send(buffer);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to fetch Napkin AI visual asset',
      });
    }
  });

  // Google Gemini AI Book Advisor Bot API
  app.get('/api/bot/gemini/status', (req, res) => {
    const clientKey = req.headers['x-gemini-key'];
    const clientModel = req.query.model;
    return res.json(getGeminiStatus(clientKey, clientModel));
  });

  app.post('/api/bot/chat', async (req, res) => {
    try {
      const { message, selectedInterests = [], history = [], user = null, apiKey, model } = req.body ?? {};
      const cleanMessage = String(message || '').trim();
      if (!cleanMessage) {
        return res.status(400).json({ error: 'message is required for AI Book Bot.' });
      }

      const resolvedKey = resolveGeminiApiKey(apiKey || req.headers['x-gemini-key']);
      if (!resolvedKey) {
        return res.status(400).json({
          error:
            'Gemini API key is not configured. Add GEMINI_API_KEY in kairo/.env or paste your Gemini key in the AI Bot settings.',
        });
      }

      const catalog = await withDatabase(async (db) => {
        const [books, copies, readingList] = await Promise.all([
          db.collection('books').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('copies').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('reading_list').find({}, { projection: { _id: 0 } }).toArray(),
        ]);
        return { books, copies, readingList };
      });

      const gemini = await askGeminiBookBot({
        message: cleanMessage,
        selectedInterests,
        history,
        user,
        books: catalog.books,
        copies: catalog.copies,
        apiKey: resolvedKey,
        model,
      });

      const bookById = new Map(catalog.books.map((b) => [b.id, b]));
      const recommendations = (gemini.recommendedBookIds || [])
        .map((id) => bookById.get(id))
        .filter((b) => b && !b.archived)
        .map((book, index) => {
          const bookCopies = catalog.copies.filter((c) => c.bookId === book.id);
          const availableCopies = bookCopies.filter((c) => c.status === 'available').length;
          const totalCopies = bookCopies.length;
          const inReadingList = catalog.readingList.some(
            (r) => r.bookId === book.id && (!user?.id || r.userId === user.id)
          );
          return {
            book,
            score: Math.max(50, 98 - index * 6),
            availableCopies,
            totalCopies,
            reasons: [`Gemini AI match · ${book.subject}`, `Located in Rack ${book.rackId}`],
            inReadingList,
          };
        });

      return res.json({
        provider: 'gemini',
        ...gemini,
        recommendations,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini AI Book Bot request failed';
      const statusCode = /not configured|missing/i.test(msg) ? 400 : 502;
      return res.status(statusCode).json({ error: msg });
    }
  });

  // Faculty & Research Scholar Published Papers & Journals Search API
  app.get('/api/research/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      const openAccessOnly = String(req.query.oa || '').toLowerCase() === 'true';
      const sort = String(req.query.sort || 'relevance');
      const result = await searchScholarlyWorks(q, { openAccessOnly, sort });
      return res.json(result);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to search published papers and journals',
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
      return await withDatabase(async (db) => {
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
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Borrow failed' });
    }
  });

  app.post('/api/loans/:id/return', async (req, res) => {
    try {
      const { id } = req.params;
      return await withDatabase(async (db) => {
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
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Return failed' });
    }
  });

  app.post('/api/loans/:id/renew', async (req, res) => {
    try {
      const { id } = req.params;
      return await withDatabase(async (db) => {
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
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Renew failed' });
    }
  });

  app.post('/api/copies/:id/reserve', async (req, res) => {
    try {
      const { id } = req.params;
      const { userId } = req.body ?? {};
      if (!userId) return res.status(400).json({ error: 'userId is required.' });
      return await withDatabase(async (db) => {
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
      });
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
      return await withDatabase(async (db) => {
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
      });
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
      return await withDatabase(async (db) => {
        const booking = await db.collection('bookings').findOne({ id });
        if (!booking) return res.status(404).json({ error: 'Booking not found.' });
        const updated = { ...booking, status };
        await db.collection('bookings').updateOne({ id }, { $set: updated });
        return res.json({ booking: updated });
      });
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
      return await withDatabase(async (db) => {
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
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create print job' });
    }
  });

  app.post('/api/print-jobs/:id/pay', async (req, res) => {
    try {
      const { id } = req.params;
      return await withDatabase(async (db) => {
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
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Payment confirmation failed' });
    }
  });

  app.post('/api/print-jobs/:id/verify-otp', async (req, res) => {
    try {
      const { id } = req.params;
      const { otp } = req.body ?? {};
      return await withDatabase(async (db) => {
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
      });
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
      return await withDatabase(async (db) => {
        const job = await db.collection('print_jobs').findOne({ id });
        if (!job) return res.status(404).json({ error: 'Print job not found.' });
        const nextPaymentStatus =
          status === 'cancelled' && job.paymentStatus === 'paid' ? 'refunded' : job.paymentStatus;
        const updated = { ...job, status, paymentStatus: nextPaymentStatus };
        await db.collection('print_jobs').updateOne({ id }, { $set: updated });
        return res.json({ job: updated });
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Status update failed' });
    }
  });

  // Server-side IST due/overdue reminder generation (includes Reg No & Loan/Copy ID)
  app.post('/api/reminders/run', async (_req, res) => {
    try {
      return await withDatabase(async (db) => {
        const [loans, books, copies, users, existing] = await Promise.all([
          db.collection('loans').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('books').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('copies').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('users').find({}, { projection: { _id: 0, password: 0 } }).toArray(),
          db.collection('notifications').find({}, { projection: { _id: 0 } }).toArray(),
        ]);

        const dateStr = getKolkataDateStr();
        const existingKeys = new Set(existing.map((n) => n.dedupKey).filter(Boolean));
        const bookTitleById = new Map(books.map((b) => [b.id, b.title]));
        const copyById = new Map(copies.map((c) => [c.id, c]));
        const userById = new Map(users.map((u) => [u.id, u]));
        const created = [];

        for (const loan of loans) {
          if (loan.status === 'returned' || Boolean(loan.returnDate)) continue;
          const title = bookTitleById.get(loan.bookId) ?? loan.bookId;
          const copy = copyById.get(loan.bookCopyId);
          const borrower = userById.get(loan.userId);
          const regTag = borrower?.memberCode ? `Reg: ${borrower.memberCode}` : `Member: ${loan.userId}`;
          const copyTag = copy?.barcode ? `${copy.barcode} (${loan.bookCopyId})` : loan.bookCopyId;

          if (loan.dueDate === dateStr) {
            const key = `due-${loan.id}-${dateStr}`;
            if (!existingKeys.has(key)) {
              existingKeys.add(key);
              created.push({
                id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                userId: loan.userId,
                title: 'Book Due Today (07:00 IST Reminder)',
                message: `[${regTag} · Loan ${loan.id} · Book ID ${copyTag}] "${title}" is due today (${loan.dueDate}). Please return or renew at the Central Library Help Desk.`,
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
                message: `[${regTag} · Loan ${loan.id} · Book ID ${copyTag}] "${title}" was due on ${loan.dueDate}. Please return it promptly to avoid late fees.`,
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
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Reminder check failed' });
    }
  });

  // Quick Due Reminder by Student Reg No / Member Code, User ID, Loan ID, or Book Copy ID/Barcode
  app.post('/api/reminders/quick', async (req, res) => {
    try {
      const rawIdentifier = String(req.body?.identifier || req.body?.userId || '').trim();
      const targetUserId = String(req.body?.userId || '').trim();
      if (!rawIdentifier && !targetUserId) {
        return res.status(400).json({ error: 'Provide a Registration No, Loan ID, Copy ID, or User ID.' });
      }

      return await withDatabase(async (db) => {
        const [loans, books, copies, users, existing] = await Promise.all([
          db.collection('loans').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('books').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('copies').find({}, { projection: { _id: 0 } }).toArray(),
          db.collection('users').find({}, { projection: { _id: 0, password: 0 } }).toArray(),
          db.collection('notifications').find({}, { projection: { _id: 0 } }).toArray(),
        ]);

        const q = rawIdentifier.toLowerCase();
        const bookById = new Map(books.map((b) => [b.id, b]));
        const copyById = new Map(copies.map((c) => [c.id, c]));
        const userById = new Map(users.map((u) => [u.id, u]));

        const matchedUser = users.find(
          (u) =>
            u.id.toLowerCase() === q ||
            String(u.memberCode || '').toLowerCase() === q ||
            String(u.email || '').toLowerCase() === q
        );

        const openLoans = loans.filter((l) => l.status !== 'returned' && !l.returnDate);
        const matchedLoans = openLoans.filter((l) => {
          const copy = copyById.get(l.bookCopyId);
          if (matchedUser && l.userId === matchedUser.id) return true;
          if (l.id.toLowerCase() === q) return true;
          if (l.bookCopyId.toLowerCase() === q) return true;
          if (l.bookId.toLowerCase() === q) return true;
          if (copy && copy.barcode.toLowerCase() === q) return true;
          if (!rawIdentifier && targetUserId && l.userId === targetUserId) return true;
          return false;
        });

        if (matchedLoans.length === 0) {
          return res.status(404).json({
            error: `No active or overdue book loans found for "${rawIdentifier || targetUserId}".`,
          });
        }

        const dateStr = getKolkataDateStr();
        const istStamp = getKolkataDateTimeLabel();
        const created = matchedLoans.map((loan) => {
          const book = bookById.get(loan.bookId);
          const copy = copyById.get(loan.bookCopyId);
          const borrower = userById.get(loan.userId);
          const regNo = borrower?.memberCode || loan.userId;
          const copyIdLabel = copy?.barcode ? `${copy.barcode} (${loan.bookCopyId})` : loan.bookCopyId;
          const isOverdue = Boolean(loan.dueDate && loan.dueDate < dateStr);
          const isDueToday = loan.dueDate === dateStr;
          const urgencyLabel = isOverdue
            ? 'OVERDUE — Return Immediately'
            : isDueToday
              ? 'DUE TODAY — Return Before 08:00 PM IST'
              : `Due on ${loan.dueDate}`;

          return {
            id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            userId: loan.userId,
            title: `Quick Due Reminder (${urgencyLabel})`,
            message: `Reg No: ${regNo} | Loan ID: ${loan.id} | Book ID: ${copyIdLabel} — "${book?.title ?? loan.bookId}" is ${isOverdue ? `overdue since ${loan.dueDate}` : `due on ${loan.dueDate}`} (Sent ${istStamp}).`,
            category: isOverdue ? 'overdue' : 'due',
            createdAt: new Date().toISOString(),
            actionPath: '/dashboard',
          };
        });

        await db.collection('notifications').insertMany(created);
        return res.status(201).json({
          createdCount: created.length,
          matchedLoans: matchedLoans.map((l) => ({
            ...l,
            bookTitle: bookById.get(l.bookId)?.title ?? l.bookId,
            copyBarcode: copyById.get(l.bookCopyId)?.barcode ?? l.bookCopyId,
            memberCode: userById.get(l.userId)?.memberCode ?? l.userId,
          })),
          notifications: [...created, ...existing],
        });
      });
    } catch (err) {
      return res.status(500).json({ error: err instanceof Error ? err.message : 'Quick reminder failed' });
    }
  });

  // Generic collection endpoints (preserved for KairoDataStore compatibility)
  app.get('/api/:collection', async (req, res) => {
    const { collection } = req.params;
    if (!ALLOWED_COLLECTIONS.has(collection)) {
      return res.status(404).json({ error: `Unknown collection: ${collection}` });
    }
    try {
      const docs = await withDatabase((db) =>
        db.collection(collection).find({}, { projection: { _id: 0 } }).toArray()
      );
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
      await withDatabase(async (db) => {
        const col = db.collection(collection);
        await col.deleteMany({});
        if (req.body.length > 0) {
          const sanitized = req.body.map(({ _id, ...rest }) => rest);
          await col.insertMany(sanitized);
        }
      });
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
