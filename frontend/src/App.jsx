import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import { ToastProvider } from './components/Toast';
import { AuthProvider, useAuth } from './components/AuthContext';
import ErrorBoundary from './components/common/ErrorBoundary';
import Dashboard from './components/Dashboard';
import InvoiceViewer from './components/InvoiceViewer';
import Invoices from './components/Invoices';
import Analytics from './components/Analytics';
import Vendors from './components/Vendors';
import Settings from './components/Settings';
import Login from './components/Login';
import Signup from './components/Signup';

// ── Icons ──────────────────────────────────────────────────────────────────
const BoltIcon = () => (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

const icons = {
    dashboard: <svg className="nav-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>,
    invoices: <svg className="nav-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
    analytics: <svg className="nav-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
    vendors: <svg className="nav-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>,
    settings: <svg className="nav-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
    logout: <svg className="nav-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>,
};

const NAV = [
    { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
    { to: '/invoices', label: 'Invoices', icon: 'invoices' },
    { to: '/analytics', label: 'Analytics', icon: 'analytics' },
    { to: '/vendors', label: 'Vendors', icon: 'vendors' },
];

// ── Protected Route ────────────────────────────────────────────────────────
function ProtectedRoute({ children }) {
    const { user, loading } = useAuth();
    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', gap: 12, fontFamily: 'Outfit, sans-serif', background: 'var(--bg-base)' }}>
            <div className="spinner" />
            <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>Loading Invoicify...</span>
        </div>
    );
    return user ? children : <Navigate to="/login" replace />;
}

// ── Sidebar ────────────────────────────────────────────────────────────────
function Sidebar() {
    const { user, logout } = useAuth();

    return (
        <aside className="sidebar">
            <div className="sidebar-logo">
                <div className="sidebar-logo-icon"><BoltIcon /></div>
                <span className="sidebar-logo-text">Invoicify</span>
                <span className="sidebar-logo-badge">v1.0</span>
            </div>

            <nav className="sidebar-nav">
                <span className="nav-section-label">Main</span>
                {NAV.map(n => (
                    <NavLink
                        key={n.to}
                        to={n.to}
                        end={n.end}
                        className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                    >
                        {icons[n.icon]}
                        {n.label}
                    </NavLink>
                ))}

                <span className="nav-section-label" style={{ marginTop: 12 }}>Account</span>
                <NavLink to="/settings" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
                    {icons.settings}
                    Settings
                </NavLink>
                <button
                    className="nav-link"
                    style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', color: '#ef4444' }}
                    onClick={logout}
                >
                    {icons.logout}
                    Sign Out
                </button>
            </nav>

            <div className="sidebar-footer">
                <div className="user-pill">
                    <div className="user-avatar" style={{ background: 'linear-gradient(135deg, #6366f1, #4f46e5)' }}>
                        {(user?.name || 'U')[0].toUpperCase()}
                    </div>
                    <div className="user-info">
                        <div className="user-name">{user?.name || 'User'}</div>
                        <div className="user-role">{user?.role || 'user'}</div>
                    </div>
                </div>
            </div>
        </aside>
    );
}

// ── App Shell (authenticated layout) ──────────────────────────────────────
function AppShell() {
    return (
        <div className="app-layout">
            <Sidebar />
            <main className="main-content">
                <Routes>
                    <Route path="/" element={<Dashboard />} />
                    <Route path="/invoices" element={<Invoices />} />
                    <Route path="/invoices/:id" element={<InvoiceViewer />} />
                    <Route path="/analytics" element={<Analytics />} />
                    <Route path="/vendors" element={<Vendors />} />
                    <Route path="/settings" element={<Settings />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </main>
        </div>
    );
}

// ── Root ───────────────────────────────────────────────────────────────────
export default function App() {
    return (
        <ErrorBoundary>
            <AuthProvider>
                <ToastProvider>
                    <Router>
                        <Routes>
                            {/* Public */}
                            <Route path="/login" element={<Login />} />
                            <Route path="/signup" element={<Signup />} />

                            {/* Protected */}
                            <Route path="/*" element={
                                <ProtectedRoute>
                                    <AppShell />
                                </ProtectedRoute>
                            } />
                        </Routes>
                    </Router>
                </ToastProvider>
            </AuthProvider>
        </ErrorBoundary>
    );
}
