import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { JanSetuProvider, useJanSetu } from './context/JanSetuContext';
import { CitizenShell } from './components/CommonUi';
import { AboutPage } from './pages/AboutPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AuthPage } from './pages/AuthPage';
import { ComplaintDetailPage } from './pages/ComplaintDetailPage';
import { HomePage } from './pages/HomePage';
import { MyComplaintsPage } from './pages/MyComplaintsPage';
import { OfficerDashboardPage } from './pages/OfficerDashboardPage';
import { SettingsPage } from './pages/SettingsPage';
import { SubmitComplaintPage } from './pages/SubmitComplaintPage';
import { TrackComplaintPage } from './pages/TrackComplaintPage';
import { UserRole } from './types/complaint';

function AppRoutes() {
  const { authLoading, firebaseUser, user, activeRole } = useJanSetu();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-mainBg flex flex-col items-center justify-center p-6 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center shadow-sm">
          <Building2 className="w-6 h-6 text-white" />
        </div>
        <div className="w-7 h-7 border-[3px] border-primary/25 border-t-primary rounded-full animate-spin" />
        <p className="text-xs font-semibold text-textSecondary">
          Initializing JanSetu 2.0...
        </p>
      </div>
    );
  }

  if (!firebaseUser || !user) {
    return <AuthPage />;
  }

  const isOfficerMode = activeRole === UserRole.OFFICER && user.isAdmin;

  if (isOfficerMode) {
    return (
      <Routes>
        <Route path="/" element={<OfficerDashboardPage />} />
        <Route path="/officer" element={<OfficerDashboardPage />} />
        <Route path="/complaint/:id" element={<ComplaintDetailPage />} />
        <Route
          path="/track"
          element={
            <CitizenShell>
              <TrackComplaintPage />
            </CitizenShell>
          }
        />
        <Route
          path="/track/:id"
          element={
            <CitizenShell>
              <TrackComplaintPage />
            </CitizenShell>
          }
        />
        <Route path="*" element={<Navigate to="/officer" replace />} />
      </Routes>
    );
  }

  return (
    <CitizenShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/report" element={<SubmitComplaintPage />} />
        <Route path="/complaints" element={<MyComplaintsPage />} />
        <Route path="/track" element={<TrackComplaintPage />} />
        <Route path="/track/:id" element={<TrackComplaintPage />} />
        <Route path="/complaint/:id" element={<ComplaintDetailPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/officer" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </CitizenShell>
  );
}

export function App() {
  return (
    <JanSetuProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </JanSetuProvider>
  );
}

export default App;
