import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import api from './services/api';
import { useLanguage } from './context/LanguageContext';

import Layout from './components/layout/Layout';
import ScrollToTop from './components/common/ScrollToTop';
import AdminRoute from './components/common/AdminRoute';
import UserRoute from './components/common/UserRoute';

import Home from './pages/Home';
import About from './pages/About';
import Communities from './pages/Communities';
import CommunityDetails from './pages/CommunityDetails';
import PeoplesVoice from './pages/PeoplesVoice';
import IndiaNetwork from './pages/IndiaNetwork';
import Events from './pages/Events';
import Reports from './pages/Reports';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import LeadershipIdeas from './pages/LeadershipIdeas';
import Contact from './pages/Contact';
const Admin = lazy(() => import('./pages/Admin'));
import AdminLogin from './pages/AdminLogin';
import CommunityChat from './pages/CommunityChat';

export default function App() {
  const { t } = useLanguage();
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/api/maintenance-status')
      .then((response) => {
        if (active) setMaintenanceMode(Boolean(response.data?.maintenance_mode));
      })
      .catch(() => {
        if (active) setMaintenanceMode(false);
      });
    return () => { active = false; };
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      {maintenanceMode && (
        <div role="alert" className="fixed inset-x-0 top-0 z-[100] bg-amber-500 px-4 py-3 text-center text-sm font-bold text-navy-950">
          {t('JODO is temporarily under maintenance. Normal citizen operations may be unavailable; admin and authentication access remains available.')}
        </div>
      )}

      <Routes>
        {/* Main Website Layout */}
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/communities" element={<Communities />} />
          <Route path="/community/:id" element={<CommunityDetails />} />
          <Route path="/peoples-voice" element={<PeoplesVoice />} />
          <Route path="/india-network" element={<IndiaNetwork />} />
          <Route path="/events" element={<Events />} />
          <Route path="/reports" element={<Reports />} />

          <Route
            path="/dashboard"
            element={
              <UserRoute>
                <Dashboard />
              </UserRoute>
            }
          />

          {/* Protected Community Chat Route */}
          <Route
            path="/community/:id/chat"
            element={
              <UserRoute>
                <CommunityChat />
              </UserRoute>
            }
          />

          <Route path="/leadership" element={<LeadershipIdeas />} />
          <Route path="/contact" element={<Contact />} />
        </Route>

        {/* Authentication */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Admin */}
        <Route path="/admin/login" element={<AdminLogin />} />

        <Route
          path="/admin"
          element={
            <AdminRoute>
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center">{t('Loading admin workspace...')}</div>}><Admin /></Suspense>
            </AdminRoute>
          }
        />
        {[
          '/admin/super',
          '/admin/national',
          '/admin/state',
          '/admin/district',
          '/admin/community',
          '/admin/content',
        ].map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <AdminRoute>
                <Suspense fallback={<div className="min-h-screen flex items-center justify-center">{t('Loading dashboard...')}</div>}><Admin /></Suspense>
              </AdminRoute>
            }
          />
        ))}
      </Routes>
    </BrowserRouter>
  );
}
