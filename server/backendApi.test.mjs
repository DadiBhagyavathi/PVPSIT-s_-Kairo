// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeMongo } from './db.mjs';
import { createKairoApp } from './index.mjs';

let server;
let baseUrl = '';
let tempDir = '';

beforeAll(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kairo-api-test-'));
  process.env.KAIRO_DB_FILE = path.join(tempDir, 'test-db.json');
  delete process.env.MONGODB_URI;

  const app = createKairoApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise((resolve) => server.close(() => resolve()));
  await closeMongo();
  delete process.env.KAIRO_DB_FILE;
  if (tempDir && fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

describe('Kairo Express Backend API', () => {
  it('serves health check and seeded dummy collections', async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    expect(healthRes.status).toBe(200);
    const health = await healthRes.json();
    expect(health.ok).toBe(true);
    expect(health.backend).toBe('local-json-db');
    expect(health.stats.books).toBeGreaterThanOrEqual(18);
    expect(health.stats.copies).toBeGreaterThanOrEqual(25);

    const booksRes = await fetch(`${baseUrl}/api/books`);
    const books = await booksRes.json();
    expect(books.length).toBeGreaterThanOrEqual(18);

    const portalRes = await fetch(`${baseUrl}/api/portal/pvpsit`);
    expect(portalRes.status).toBe(200);
    const portal = await portalRes.json();
    expect(portal.institution).toContain('PVPSIT');
  });

  it('authenticates student, faculty, and staff demo accounts', async () => {
    const bad = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@kairo.demo', password: 'wrong' }),
    });
    expect(bad.status).toBe(401);

    const okFaculty = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'faculty@kairo.demo', password: 'Faculty123' }),
    });
    expect(okFaculty.status).toBe(200);
    const facultyData = await okFaculty.json();
    expect(facultyData.user.role).toBe('faculty');
  });

  it('handles atomic borrow, waitlist reserve, renew, and return with availability alerts', async () => {
    const borrowRes = await fetch(`${baseUrl}/api/loans/borrow`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookId: 'BK-001',
        copyId: 'CP-1001',
        userId: 'USR-STU-01',
        userName: 'Aarav Sharma',
      }),
    });
    expect(borrowRes.status).toBe(201);
    const { loan } = await borrowRes.json();
    expect(loan.bookCopyId).toBe('CP-1001');

    const doubleBorrow = await fetch(`${baseUrl}/api/loans/borrow`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookId: 'BK-001',
        copyId: 'CP-1001',
        userId: 'USR-STU-02',
        userName: 'Zoya Khan',
      }),
    });
    expect(doubleBorrow.status).toBe(409);

    const reserveRes = await fetch(`${baseUrl}/api/copies/CP-1001/reserve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'USR-STU-02' }),
    });
    expect(reserveRes.status).toBe(200);

    const renewRes = await fetch(`${baseUrl}/api/loans/${loan.id}/renew`, { method: 'POST' });
    expect(renewRes.status).toBe(200);

    const returnRes = await fetch(`${baseUrl}/api/loans/${loan.id}/return`, { method: 'POST' });
    expect(returnRes.status).toBe(200);
    const returned = await returnRes.json();
    expect(returned.loan.status).toBe('returned');
    expect(returned.copy.status).toBe('reserved');
    expect(returned.availabilityNotif.category).toBe('availability');
    expect(returned.availabilityNotif.userId).toBe('USR-STU-02');
  });

  it('enforces seat booking conflicts and 1-seat-per-student-per-slot', async () => {
    const createRes = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'USR-FAC-01',
        userName: 'Dr. Kavitha Rao',
        seatId: 'SEAT-R2',
        date: '2026-12-10',
        startTime: '10:00',
        endTime: '12:00',
      }),
    });
    expect(createRes.status).toBe(201);
    const { booking } = await createRes.json();

    const seatConflict = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'USR-STU-01',
        userName: 'Aarav Sharma',
        seatId: 'SEAT-R2',
        date: '2026-12-10',
        startTime: '10:00',
        endTime: '12:00',
      }),
    });
    expect(seatConflict.status).toBe(409);

    const userConflict = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'USR-FAC-01',
        userName: 'Dr. Kavitha Rao',
        seatId: 'SEAT-R3',
        date: '2026-12-10',
        startTime: '10:00',
        endTime: '12:00',
      }),
    });
    expect(userConflict.status).toBe(409);

    const checkIn = await fetch(`${baseUrl}/api/bookings/${booking.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'checked-in' }),
    });
    expect(checkIn.status).toBe(200);
    expect((await checkIn.json()).booking.status).toBe('checked-in');
  });

  it('enforces full OTP-gated E-Print workflow and deduplicated reminders', async () => {
    const createJob = await fetch(`${baseUrl}/api/print-jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'USR-STU-01',
        userName: 'Aarav Sharma',
        fileName: 'lab-report.pdf',
        totalPages: 10,
        selectedPages: 10,
        pageRange: '1-10',
        copies: 2,
        colourMode: 'bw',
        printSides: 'double',
      }),
    });
    expect(createJob.status).toBe(201);
    const { job } = await createJob.json();
    expect(job.estimatedCost).toBe(30);
    expect(job.status).toBe('awaiting-payment');

    const payRes = await fetch(`${baseUrl}/api/print-jobs/${job.id}/pay`, { method: 'POST' });
    expect(payRes.status).toBe(200);
    const paid = (await payRes.json()).job;
    expect(paid.status).toBe('awaiting-otp');

    const badOtp = await fetch(`${baseUrl}/api/print-jobs/${job.id}/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp: '000000' }),
    });
    expect(badOtp.status).toBe(400);

    const goodOtp = await fetch(`${baseUrl}/api/print-jobs/${job.id}/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ otp: paid.otp }),
    });
    expect(goodOtp.status).toBe(200);
    expect((await goodOtp.json()).job.status).toBe('printing');

    const completeRes = await fetch(`${baseUrl}/api/print-jobs/${job.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' }),
    });
    expect(completeRes.status).toBe(200);
    expect((await completeRes.json()).job.status).toBe('completed');

    const rem1 = await fetch(`${baseUrl}/api/reminders/run`, { method: 'POST' });
    expect(rem1.status).toBe(200);
    const rem2 = await fetch(`${baseUrl}/api/reminders/run`, { method: 'POST' });
    expect((await rem2.json()).createdCount).toBe(0);
  });

  it('serves National Library portal, Research search, and Quick Reminder by Reg No', async () => {
    const nliRes = await fetch(`${baseUrl}/api/portal/national-library`);
    expect(nliRes.status).toBe(200);
    const nli = await nliRes.json();
    expect(nli.institution).toBe('National Library of India');
    expect(nli.portalUrl).toContain('nationallibrary.gov.in');
    expect(nli.eResources.length).toBeGreaterThan(0);

    const researchRes = await fetch(`${baseUrl}/api/research/search?q=Raft`);
    expect(researchRes.status).toBe(200);
    const research = await researchRes.json();
    expect(Array.isArray(research.works)).toBe(true);
    expect(research.works.length).toBeGreaterThan(0);

    const quickRes = await fetch(`${baseUrl}/api/reminders/quick`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '22501A0542' }),
    });
    expect(quickRes.status).toBe(201);
    const quick = await quickRes.json();
    expect(quick.createdCount).toBeGreaterThan(0);
    expect(quick.notifications[0].message).toContain('Reg No: 22501A0542');

    const examsRes = await fetch(`${baseUrl}/api/exams/upcoming`);
    expect(examsRes.status).toBe(200);
    const examsData = await examsRes.json();
    expect(examsData.portals.length).toBe(9);
    expect(examsData.exams.some((e) => e.id === 'EXM-GATE-2027')).toBe(true);
    expect(
      examsData.bookGuide.some(
        (b) => b.examTag === 'NPTEL_C language' && b.author.includes('Dennis Ritchie') && b.rackNo === 'Rack 5A'
      )
    ).toBe(true);

    const alertRes = await fetch(`${baseUrl}/api/exams/alert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'USR-STU-01', memberCode: '22501A0542', examId: 'EXM-GATE-2027' }),
    });
    expect(alertRes.status).toBe(201);
    const alertData = await alertRes.json();
    expect(alertData.createdCount).toBe(1);
    expect(alertData.notifications[0].category).toBe('exam-alert');

    const visualRes = await fetch(`${baseUrl}/api/visuals/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'AI Pipeline',
        text: 'Neural Networks: CNN, Transformer\nAccuracy: CNN: 91%, Transformer: 96%\nTerms: NLP (Natural Language Processing)',
      }),
    });
    expect(visualRes.status).toBe(200);
    const visualData = await visualRes.json();
    expect(visualData.mindMap.branches.length).toBeGreaterThanOrEqual(2);
    expect(visualData.barGraph.bars.length).toBeGreaterThanOrEqual(2);
    expect(visualData.acronyms.some((a) => a.acronym === 'NLP')).toBe(true);

    const napkinStatus = await fetch(`${baseUrl}/api/napkin/status`);
    expect(napkinStatus.status).toBe(200);
    expect((await napkinStatus.json()).endpoint).toBe('https://api.napkin.ai/v1/visual');

    const geminiStatus = await fetch(`${baseUrl}/api/bot/gemini/status`);
    expect(geminiStatus.status).toBe(200);
    const geminiStatusData = await geminiStatus.json();
    expect(geminiStatusData.endpoint).toContain('generativelanguage.googleapis.com');

    const geminiEmptyMsg = await fetch(`${baseUrl}/api/bot/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '' }),
    });
    expect(geminiEmptyMsg.status).toBe(400);

    const geminiNoKey = await fetch(`${baseUrl}/api/bot/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Recommend ML books', apiKey: '' }),
    });
    if (!geminiStatusData.configured) {
      expect(geminiNoKey.status).toBe(400);
      expect((await geminiNoKey.json()).error).toContain('Gemini API key');
    }
  });
});
