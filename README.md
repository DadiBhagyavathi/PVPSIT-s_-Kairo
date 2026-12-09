# KAIRO — PVPSIT Central Library Web App

**Tagline:** *Discover. Locate. Print. Reserve. Learn.*  
Built for the Central Library of **Prasad V. Potluri Siddhartha Institute of Technology (PVPSIT)**, Vijayawada, Andhra Pradesh.

## Setup & Run

```bash
npm install
npm run dev:full   # Runs Express Backend (:4000) + Vite Frontend (:5173) together
npm run dev        # Frontend only at http://127.0.0.1:5173
npm run server     # Express API on :4000 (MongoDB Atlas if MONGODB_URI set, else persistent local JSON DB)
npm run build      # TypeScript check (tsc -b) + Vite production build
npm test           # Vitest unit, component & backend API integration tests
npm run test:e2e   # Playwright end-to-end tests
```

## Demo Credentials

- **Student:** `student@kairo.demo` / `Student123`
- **Faculty:** `faculty@kairo.demo` / `Faculty123`
- **Staff:** `staff@kairo.demo` / `Staff123`

## Security & Simulation Disclosures

- **Simulated Authentication & Route Guards:** Login validation and role guards (`RequireAuth`, `RequireRole`) run against demo accounts for demonstration and are **not** production security.
- **Simulated Payment & Printer:** E-Print order checkout is simulated; **no card details are collected or stored**. No physical printer hardware is connected, and no print job is released until Staff verifies the 6-digit OTP in the Staff Portal.
- **In-Browser Scheduler:** Due-today and overdue reminders (`07:00 AM Asia/Kolkata`) run while the app is open in a browser tab (or via the **"Run reminders now"** demo button / `/api/reminders/run`).
- **Prototype Map & Seat Pre-Booking:** The Digital Library Twin is explicitly labeled a **prototype map — not an architectural survey**. Seat pre-booking does **not** connect to occupancy sensors; availability reflects pre-bookings only.
- **Sample Data vs. Official PVPSIT Portal:** `data-input/*.csv` entries marked `(Sample)` are sample records; live holdings, timings, e-resources, and library staff profiles are fetched from `https://www.pvpsiddhartha.ac.in/department_library.html` via `/api/portal/pvpsit` (with offline baseline cache fallback).

## Feature Status

### Implemented
- **Full-Stack Persistence:** Express 5 REST API (`server/index.mjs`) supporting MongoDB Atlas when `MONGODB_URI` is configured and zero-config persistent local JSON DB (`server/data/kairo-db.json`) otherwise, plus browser `localStorage` + `IndexedDB` offline fallback.
- **UI & State:** React + TypeScript + Vite + Tailwind CSS v4 (Navy / White / Violet + Light & Dark themes), Zustand (`authStore`, `themeStore`), React Hook Form + Zod login, Recharts analytics, `pdfjs-dist` PDF page counting & preview.
- **Smart Discovery & AI Book Bot:** Multi-filter catalog search, borrow/reserve/waitlist circulation, transparent Rule-Based Recommendations, and catalog-grounded AI Book Advisor Bot (page + floating drawer).
- **Voice Commands & TTS:** Web Speech API voice commands in Topbar & AI Book Bot (navigation, search, rack lookup, theme toggle, bot Q&A, spoken replies).
- **Digital Library Twin:** Interactive SVG floor map with zoom, pan, rack/shelf highlighting, and Dijkstra shortest-path walking directions.
- **Full E-Print Workflow:** PDF Upload (IndexedDB) → Customize → Live Cost → Simulated Payment → 6-Digit OTP → Staff OTP Verification → Release/Cancel/Receipt.
- **Seat Pre-Booking & Notifications:** Conflict & 1-seat-per-student-per-slot enforcement, check-in/release lifecycle, and deduplicated 07:00 IST reminders.
- **Academic Repository, Exam Hub & Digital Library:** Preview & download uploaded PDFs, access-level controls, competitive exam tracks (GATE/ESE/UPSC/APPSC/GRE/CAT), and PVPSIT Portal live sync.
- **Staff Portal:** Analytics charts, Staff Roster status management, Catalog Add/Edit/Archive/Copy management, Circulation Desk, E-Print Queue + OTP verification, Repository uploads, Broadcast announcements, Seat Bookings management, and CSV Importer.

### Future-Ready Interfaces Only (`src/services/future/interfaces.ts`)
- FastAPI & MySQL adapters, authorized LIBSYS10 bridge, hardware printer spooler, live payment gateway, email/SMS/push dispatcher, OCR pipeline, QR shelf locator, and live seat occupancy sensors.
