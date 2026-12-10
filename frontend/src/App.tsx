import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { AuditoriumPage } from './pages/AuditoriumPage';
import { NotFoundPage } from './pages/ComingSoonPage';
import { InvitationPage } from './pages/InvitationPage';
import { LandingPage } from './pages/LandingPage';
import { ParticipatePage } from './pages/ParticipatePage';
import { AdminClientsPage } from './pages/admin/AdminClientsPage';
import { AdminEventPage } from './pages/admin/AdminEventPage';
import { AdminEventsPage } from './pages/admin/AdminEventsPage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminPreviewPage } from './pages/admin/AdminPreviewPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/i/:slug" element={<InvitationPage />} />
        <Route path="/participar/:codigo" element={<ParticipatePage />} />
        <Route path="/auditorio/:codigo" element={<AuditoriumPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminEventsPage />} />
        <Route path="/admin/eventos/:id" element={<AdminEventPage />} />
        <Route path="/admin/eventos/:id/vista-previa" element={<AdminPreviewPage />} />
        <Route path="/admin/clientes" element={<AdminClientsPage />} />
        <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
