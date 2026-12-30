import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import PwaInstallPrompt from './components/PwaInstallPrompt';
import Login from './pages/Login';

const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Guests = lazy(() => import('./pages/Guests'));
const Visits = lazy(() => import('./pages/Visits'));
const VisitEditor = lazy(() => import('./pages/VisitEditor'));
const Birthdays = lazy(() => import('./pages/Birthdays'));
const BirthdayEditor = lazy(() => import('./pages/BirthdayEditor'));
const ThemeBuilder = lazy(() => import('./pages/ThemeBuilder'));
const Assets = lazy(() => import('./pages/Assets'));
const Profile = lazy(() => import('./pages/Profile'));

function PageLoader() {
  return (
    <div className="min-h-[45vh] flex flex-col items-center justify-center gap-3">
      <div className="w-9 h-9 rounded-full border-[3px] border-gold-400/20 border-t-gold-400 animate-spin" />
      <p className="text-xs text-gold-200/70 tracking-wide">Loading...</p>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Always unlock body scroll and jump cleanly to top when changing pages (fixes mobile editor entry)
    document.body.style.overflow = '';
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3200,
            style: {
              background: '#2a070d',
              color: '#fff8e1',
              border: '1px solid rgba(245, 196, 81, 0.35)',
              borderRadius: '12px',
            },
          }}
        />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route
              element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Dashboard />} />
              <Route path="/guests" element={<Guests />} />
              <Route path="/visits" element={<Visits />} />
              <Route path="/visits/:id/edit" element={<VisitEditor />} />
              <Route path="/birthdays" element={<Birthdays />} />
              <Route path="/birthdays/:guestId/edit" element={<BirthdayEditor />} />
              <Route path="/assets" element={<Assets />} />
              <Route path="/themes" element={<ThemeBuilder />} />
              <Route path="/profile" element={<Profile />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        <PwaInstallPrompt />
      </BrowserRouter>
    </AuthProvider>
  );
}
