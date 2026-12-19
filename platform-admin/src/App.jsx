import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth, accessible, home } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SchoolProfilePage from './pages/SchoolProfilePage';
import SchoolsPage from './pages/SchoolsPage';
import PlansPage from './pages/PlansPage';
import FinancePage from './pages/FinancePage';
import BillingPage from './pages/BillingPage';
import LeadsPage from './pages/LeadsPage';
import DomainsPage from './pages/DomainsPage';
import UsersPage from './pages/UsersPage';
import SettingsPage from './pages/SettingsPage';
import AuditPage from './pages/AuditPage';
import ReportsPage from './pages/ReportsPage';
import SupportPage from './pages/SupportPage';
import TeamPage, { ActivatePage } from './pages/TeamPage';
import IntegrationsPage from './pages/IntegrationsPage';
import HealthPage from './pages/HealthPage';
import SalesPage from './pages/SalesPage';

const pages = {
  '/': DashboardPage, '/schools': SchoolsPage, '/schools/:id': SchoolProfilePage, '/plans': PlansPage, '/billing': BillingPage, '/finance': FinancePage,
  '/leads': LeadsPage, '/domains': DomainsPage, '/users': UsersPage, '/audit': AuditPage,
  '/integrations': IntegrationsPage, '/settings': SettingsPage, '/reports': ReportsPage, '/support': SupportPage,
  '/team': TeamPage, '/sales': SalesPage, '/health': HealthPage
};
export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <p className="py-20 text-center">Checking your session…</p>;
  const fallback = <Navigate to={home(user)} replace />;
  return <Routes>
    <Route path="/login" element={user ? fallback : <LoginPage />} />
    <Route path="/school-invite" element={<ActivatePage school />} />
    <Route path="/activate" element={<ActivatePage />} />
    <Route path="/help" element={!user ? <LoginPage customer /> : user.customer ? <SupportPage /> : fallback} />
    {Object.entries(pages).map(([path, Page]) => <Route key={path} path={path} element={accessible(user, path) ? <Page /> : fallback} />)}
    <Route path="*" element={fallback} />
  </Routes>;
}
