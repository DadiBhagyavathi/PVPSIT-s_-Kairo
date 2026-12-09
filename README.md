# KAIRO — PVPSIT Central Library Web App

**Tagline:** *Discover. Locate. Print. Reserve. Learn.*  
Built for the Central Library of **Prasad V. Potluri Siddhartha Institute of Technology (PVPSIT)**, Vijayawada, Andhra Pradesh.

## Setup & Run

```bash
npm install
npm run dev        # Frontend at http://127.0.0.1:5173
npm run server     # Optional MongoDB Atlas + Official PVPSIT Portal Sync API on :4000
npm run build      # TypeScript check (tsc -b) + Vite production build
npm test           # Vitest unit & component tests
npm run test:e2e   # Playwright end-to-end tests
```

## Demo Credentials

- **Student:** `student@kairo.demo` / `Student123`
- **Staff:** `staff@kairo.demo` / `Staff123`

## Security & Simulation Disclosures

- **Simulated Authentication & Route Guards:** Login validation and role guards (`RequireAuth`, `RequireRole`) run client-side for demonstration and are **not** production security.
- **Simulated Payment & Printer:** E-Print order checkout is simulated; **no card details are collected or stored**. No physical printer hardware is connected, and no print job is released until Staff verifies the 6-digit OTP in the Staff Portal.
- **In-Browser Scheduler:** Due-today and overdue reminders (`07:00 AM Asia/Kolkata`) run only while the app is open in a browser tab (or via the **"Run reminders now"** demo button). Nothing runs when the browser is closed.
- **Prototype Map & Seat Pre-Booking:** The Digital Library Twin is explicitly labeled a **prototype map — not an architectural survey**. Seat pre-booking does **not** connect to occupancy sensors; availability reflects pre-bookings only.
- **Sample Data vs. Official PVPSIT Portal:** `data-input/*.csv` entries marked `(Sample)` are sample records; live holdings, timings, e-resources, and library staff profiles are fetched from `https://www.pvpsiddhartha.ac.in/department_library.html` via `/api/portal/pvpsit`.

## Feature Status

### Implemented
- React + TypeScript + Vite + Tailwind CSS v4 (Navy / White / Violet + Light & Dark themes)
- Zustand state stores (`authStore`, `themeStore`), React Hook Form + Zod login, Recharts analytics, `pdfjs-dist` PDF page counting & preview
- `localStorage` for records + `IndexedDB` for uploaded PDF files + optional MongoDB Atlas & PVPSIT official portal API sync
- Book Discovery & Rule-Based Recommendations (transparent matching rules)
- Digital Library Twin SVG floor map with zoom, pan, rack/shelf highlighting, and shortest-path walking directions
- Full E-Print workflow (Upload → Customize → Live Cost → Simulated Payment → OTP → Staff OTP Verification → Release/Cancel/Receipt)
- Notifications center with deduplicated 07:00 IST reminders
- Seat Pre-Booking with conflict & 1-seat-per-student-per-slot enforcement
- Academic Repository, Competitive Exam Hub (GATE/ESE/UPSC/APPSC/GRE/CAT), Digital Library Portal, and Staff Portal (Catalog CRUD, Copies, Issue/Return, Overdue, CSV Importer, Announcements)

### Future-Ready Interfaces Only (`src/services/future/interfaces.ts`)
- FastAPI & MySQL adapters, authorized LIBSYS10 bridge, hardware printer spooler, payment gateway, email/SMS/push dispatcher, OCR pipeline, AI recommender, library chatbot, QR shelf locator, and live seat occupancy sensors.
