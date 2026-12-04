import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuditoriumPage } from './pages/AuditoriumPage';
import { NotFoundPage } from './pages/ComingSoonPage';
import { LandingPage } from './pages/LandingPage';
import { ParticipatePage } from './pages/ParticipatePage';
import { AdminEventPage } from './pages/admin/AdminEventPage';
import { AdminEventsPage } from './pages/admin/AdminEventsPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/participar/:codigo" element={<ParticipatePage />} />
        <Route path="/auditorio/:codigo" element={<AuditoriumPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminEventsPage />} />
        <Route path="/admin/eventos/:id" element={<AdminEventPage />} />
        <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
