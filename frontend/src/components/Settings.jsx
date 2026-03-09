import React, { useEffect, useState } from 'react';
import { useToast } from './Toast';
import { useAuth } from './AuthContext';
import api from '../api';

// ── Section ──────────────────────────────────────────────────────────────────
function Section({ title, subtitle, icon, children }) {
    return (
        <div className="card" style={{ marginBottom: 20 }}>
            <div style={{ padding: '20px 24px 0', display: 'flex', alignItems: 'flex-start', gap: 14, borderBottom: '1px solid var(--border)', paddingBottom: 16, marginBottom: 0 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, var(--primary), #4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexShrink: 0 }}>
                    {icon}
                </div>
                <div>
                    <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>{title}</div>
                    {subtitle && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{subtitle}</div>}
                </div>
            </div>
            <div style={{ padding: '20px 24px 24px' }}>{children}</div>
        </div>
    );
}

// ── Toggle ────────────────────────────────────────────────────────────────────
function Toggle({ checked, onChange }) {
    return (
        <div onClick={onChange} style={{ width: 44, height: 24, borderRadius: 12, background: checked ? 'var(--primary)' : 'var(--border-light)', cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
            <div style={{ width: 18, height: 18, borderRadius: '50%', background: checked ? '#fff' : 'var(--text-muted)', position: 'absolute', top: 3, left: checked ? 23 : 3, transition: 'left 0.2s', boxShadow: '0 1px 4px rgba(0,0,0,0.2)' }} />
        </div>
    );
}

// ── Row ──────────────────────────────────────────────────────────────────────
function Row({ label, desc, children }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, padding: '14px 0', borderBottom: '1px solid var(--border-light)' }}>
            <div>
                <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>{label}</div>
                {desc && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{desc}</div>}
            </div>
            <div style={{ flexShrink: 0 }}>{children}</div>
        </div>
    );
}

const inputSm = {
    padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border)',
    fontSize: 13, fontFamily: 'inherit', outline: 'none', background: 'rgba(255,255,255,0.02)', color: 'var(--text-primary)'
};

// ── Main Component ─────────────────────────────────────────────────────────────
export default function Settings() {
    const toast = useToast();
    const { user, updateProfile, logout } = useAuth();

    const [settings, setSettings] = useState({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [profileForm, setProfileForm] = useState({ name: user?.name || '', password: '', confirm: '' });
    const [profileSaving, setProfileSaving] = useState(false);

    useEffect(() => {
        api.get('/settings')
            .then(res => {
                // Flatten to key → value map for easier state management
                const flat = {};
                for (const [k, v] of Object.entries(res.data)) flat[k] = v.value;
                setSettings(flat);
            })
            .catch(() => toast.error('Failed to load settings'))
            .finally(() => setLoading(false));
    }, []);

    const set = (key, val) => setSettings(prev => ({ ...prev, [key]: val }));
    const getBool = key => settings[key] === 'true';

    const saveAll = async () => {
        setSaving(true);
        try {
            await api.put('/settings', settings);
            toast.success('Settings saved successfully!');
        } catch { toast.error('Failed to save settings.'); }
        finally { setSaving(false); }
    };

    const saveProfile = async () => {
        if (profileForm.password && profileForm.password !== profileForm.confirm) {
            toast.error('Passwords do not match.');
            return;
        }
        if (profileForm.password && profileForm.password.length < 6) {
            toast.error('Password must be at least 6 characters.');
            return;
        }
        setProfileSaving(true);
        try {
            const payload = { name: profileForm.name };
            if (profileForm.password) payload.password = profileForm.password;
            await updateProfile(payload);
            setProfileForm(p => ({ ...p, password: '', confirm: '' }));
            toast.success('Profile updated!');
        } catch (err) { toast.error(err.response?.data?.error || 'Update failed.'); }
        finally { setProfileSaving(false); }
    };

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400, gap: 12 }}>
            <div className="spinner" />
            <span style={{ color: 'var(--text-secondary)' }}>Loading settings…</span>
        </div>
    );

    return (
        <>
            {/* Header */}
            <div className="page-header">
                <div>
                    <div className="page-title">Settings</div>
                    <div className="page-subtitle">Configure your Invoicify preferences and account</div>
                </div>
                <button className="btn btn-primary" onClick={saveAll} disabled={saving}>
                    {saving ? 'Saving…' : '✓ Save Changes'}
                </button>
            </div>

            <div className="section" style={{ maxWidth: 760, margin: '0 auto' }}>
                {/* ── Profile ── */}
                <Section title="Account Profile" subtitle="Your personal information and login credentials"
                    icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>}>

                    {/* Avatar */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20, padding: 16, background: 'rgba(255,255,255,0.02)', borderRadius: 12 }}>
                        <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary), #4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 800, color: '#fff' }}>
                            {(user?.name || '?')[0].toUpperCase()}
                        </div>
                        <div>
                            <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--text-primary)' }}>{user?.name}</div>
                            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{user?.email}</div>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 4, fontSize: 11, fontWeight: 600, color: 'var(--primary)', background: 'rgba(129,140,248,0.1)', padding: '2px 8px', borderRadius: 6 }}>
                                {(user?.role || 'user').toUpperCase()}
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <div className="form-group">
                            <label className="form-label">Full Name</label>
                            <input type="text" className="form-input" value={profileForm.name}
                                onChange={e => setProfileForm(p => ({ ...p, name: e.target.value }))} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Email (read-only)</label>
                            <input type="email" className="form-input" value={user?.email || ''} disabled style={{ opacity: 0.5 }} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">New Password</label>
                            <input type="password" className="form-input" placeholder="Leave blank to keep current"
                                value={profileForm.password}
                                onChange={e => setProfileForm(p => ({ ...p, password: e.target.value }))} />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Confirm Password</label>
                            <input type="password" className="form-input" placeholder="Repeat new password"
                                value={profileForm.confirm}
                                onChange={e => setProfileForm(p => ({ ...p, confirm: e.target.value }))} />
                        </div>
                    </div>
                    <button className="btn btn-secondary" onClick={saveProfile} disabled={profileSaving} style={{ marginTop: 4 }}>
                        {profileSaving ? 'Saving…' : 'Update Profile'}
                    </button>
                </Section>

                {/* ── OCR ── */}
                <Section title="OCR Configuration" subtitle="Control how documents are processed by Tesseract"
                    icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>}>

                    <Row label="Scan DPI" desc="Higher DPI = better accuracy but slower processing">
                        <select style={inputSm} value={settings.ocr_dpi || '300'} onChange={e => set('ocr_dpi', e.target.value)}>
                            {['150', '200', '300', '400', '600'].map(d => <option key={d} value={d}>{d} DPI</option>)}
                        </select>
                    </Row>
                    <Row label="Contrast Enhancement" desc="Multiplier applied to image contrast before OCR (1.0 = none)">
                        <input type="number" style={{ ...inputSm, width: 80 }} step="0.1" min="1" max="4"
                            value={settings.ocr_contrast || '2.0'} onChange={e => set('ocr_contrast', e.target.value)} />
                    </Row>
                    <Row label="Sharpening Factor" desc="Image sharpening before OCR (1.0 = none)">
                        <input type="number" style={{ ...inputSm, width: 80 }} step="0.1" min="1" max="5"
                            value={settings.ocr_sharpen || '2.5'} onChange={e => set('ocr_sharpen', e.target.value)} />
                    </Row>
                    <Row label="Fallback USD → INR Rate" desc="Used when live exchange rate API is unavailable">
                        <input type="number" style={{ ...inputSm, width: 100 }} step="0.01" min="1"
                            value={settings.fallback_rate || '86.0'} onChange={e => set('fallback_rate', e.target.value)} />
                    </Row>
                </Section>

                {/* ── Invoice Defaults ── */}
                <Section title="Invoice Defaults" subtitle="Default values and processing behaviour"
                    icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>}>

                    <Row label="Default Currency" desc="Currency assumed when none is detected in the document">
                        <select style={inputSm} value={settings.default_currency || 'INR'} onChange={e => set('default_currency', e.target.value)}>
                            {['INR', 'USD', 'EUR', 'GBP', 'AUD', 'SGD'].map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </Row>
                    <Row label="Auto-Approve Clean Invoices" desc="Automatically set status to PROCESSED when there are no validation warnings">
                        <Toggle checked={getBool('auto_approve')} onChange={() => set('auto_approve', String(!getBool('auto_approve')))} />
                    </Row>
                    <Row label="Items Per Page" desc="Number of rows shown in the invoice table">
                        <select style={inputSm} value={settings.items_per_page || '50'} onChange={e => set('items_per_page', e.target.value)}>
                            {['10', '25', '50', '100'].map(n => <option key={n} value={n}>{n} per page</option>)}
                        </select>
                    </Row>
                    <Row label="Include Line Items in CSV Export" desc="Add a row per line item below each invoice summary">
                        <Toggle checked={getBool('csv_include_items')} onChange={() => set('csv_include_items', String(!getBool('csv_include_items')))} />
                    </Row>
                </Section>

                {/* ── UI Preferences ── */}
                <Section title="UI Preferences" subtitle="Notifications and display behaviour"
                    icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>}>

                    <Row label="Confirm Before Delete" desc="Show a confirmation dialog when deleting an invoice">
                        <Toggle checked={getBool('delete_confirm')} onChange={() => set('delete_confirm', String(!getBool('delete_confirm')))} />
                    </Row>
                    <Row label="Review Required Notifications" desc="Show a toast notification when an invoice needs manual review">
                        <Toggle checked={getBool('notify_review')} onChange={() => set('notify_review', String(!getBool('notify_review')))} />
                    </Row>
                </Section>

                {/* ── Company ── */}
                <Section title="Company Information" subtitle="Used in CSV exports and report headers"
                    icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>}>
                    <Row label="Company Name" desc="">
                        <input type="text" style={{ ...inputSm, width: 200 }} value={settings.company_name || ''} onChange={e => set('company_name', e.target.value)} />
                    </Row>
                    <Row label="Company Email" desc="">
                        <input type="email" style={{ ...inputSm, width: 200 }} value={settings.company_email || ''} onChange={e => set('company_email', e.target.value)} />
                    </Row>
                </Section>

                {/* ── About / Danger Zone ── */}
                <Section title="About & System" subtitle="Application information and dangerous actions"
                    icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}>
                    <div style={{ display: 'flex', gap: 16, padding: '12px 0', flexWrap: 'wrap' }}>
                        {[['Version', 'v1.0.0'], ['Backend', 'Flask + SQLite'], ['OCR Engine', 'Tesseract'], ['Frontend', 'React + Recharts']].map(([k, v]) => (
                            <div key={k} style={{ padding: '10px 16px', background: 'rgba(255,255,255,0.02)', borderRadius: 10, fontSize: 12 }}>
                                <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>{k}: </span>
                                <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{v}</span>
                            </div>
                        ))}
                    </div>
                    <div style={{ marginTop: 16, padding: 16, background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12 }}>
                        <div style={{ fontWeight: 700, color: '#fca5a5', marginBottom: 8, fontSize: 13 }}>⚠ Danger Zone</div>
                        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>Signing out will end your current session.</p>
                        <button className="btn btn-danger btn-sm" onClick={logout}>Sign Out</button>
                    </div>
                </Section>

                {/* Save button at bottom */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', paddingBottom: 40 }}>
                    <button className="btn btn-primary" onClick={saveAll} disabled={saving}>
                        {saving ? 'Saving…' : '✓ Save All Settings'}
                    </button>
                </div>
            </div>
        </>
    );
}
