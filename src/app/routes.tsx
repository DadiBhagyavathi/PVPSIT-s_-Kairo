import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout';
import { AcademicDocumentsPage } from '@/features/academic-documents';
import { LoginPage } from '@/features/authentication';
import { BookBotPage } from '@/features/book-bot';
import { BookDiscoveryPage } from '@/features/book-discovery';
import { BookingsPage } from '@/features/bookings';
import { DashboardPage } from '@/features/dashboard';
import { DigitalLibraryPage } from '@/features/digital-library';
import { EPrintPage } from '@/features/eprint';
import { ExamAlertsPage } from '@/features/exam-alerts';
import { ExamHubPage } from '@/features/exam-hub';
import { LibraryTwinPage } from '@/features/library-twin';
import { NationalLibraryPage } from '@/features/national-library';
import { NotificationsPage } from '@/features/notifications';
import { PvpsitPortalPage } from '@/features/pvpsit-portal';
import { RecommendationsPage } from '@/features/recommendations';
import { ResearchPapersPage } from '@/features/research-papers';
import { StaffManagementPage } from '@/features/staff-management';
import { VisualStudioPage } from '@/features/visual-studio';
import { RequireAuth, RequireRole } from './guards';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/pvpsit-portal" element={<PvpsitPortalPage />} />
          <Route path="/national-library" element={<NationalLibraryPage />} />
          <Route path="/discover" element={<BookDiscoveryPage />} />
          <Route path="/recommendations" element={<RecommendationsPage />} />
          <Route path="/book-bot" element={<BookBotPage />} />
          <Route path="/library-twin" element={<LibraryTwinPage />} />
          <Route path="/eprint" element={<EPrintPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/exam-hub" element={<ExamHubPage />} />
          <Route path="/exam-alerts" element={<ExamAlertsPage />} />
          <Route path="/research-papers" element={<ResearchPapersPage />} />
          <Route path="/visual-studio" element={<VisualStudioPage />} />
          <Route path="/digital-library" element={<DigitalLibraryPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/academic-documents" element={<AcademicDocumentsPage />} />
          <Route
            path="/staff-management"
            element={
              <RequireRole roles={['staff']}>
                <StaffManagementPage />
              </RequireRole>
            }
          />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};
