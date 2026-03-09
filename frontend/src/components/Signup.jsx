import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';

const BoltIcon = () => (
    <svg width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
    </svg>
);

export default function Signup() {
    const { register } = useAuth();
    const navigate = useNavigate();

    const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = e => setForm({ ...form, [e.target.name]: e.target.value });

    const handleSubmit = async e => {
        e.preventDefault();
        setError('');
        if (form.password !== form.confirm) {
            setError('Passwords do not match.');
            return;
        }
        if (form.password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }
        setLoading(true);
        try {
            await register(form.name, form.email, form.password);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.error || 'Registration failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)',
            fontFamily: "'Inter', sans-serif",
        }}>
            <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
                <div style={{ position: 'absolute', top: '8%', right: '10%', width: 450, height: 450, background: 'radial-gradient(circle, rgba(99,102,241,0.12), transparent)', borderRadius: '50%' }} />
                <div style={{ position: 'absolute', bottom: '10%', left: '12%', width: 280, height: 280, background: 'radial-gradient(circle, rgba(16,185,129,0.1), transparent)', borderRadius: '50%' }} />
            </div>

            <div style={{ width: '100%', maxWidth: 440, padding: '0 24px', position: 'relative', zIndex: 1 }}>
                {/* Logo */}
                <div style={{ textAlign: 'center', marginBottom: 36 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 56, height: 56, borderRadius: 16, background: 'linear-gradient(135deg, #6366f1, #4f46e5)', marginBottom: 16, boxShadow: '0 8px 32px rgba(99,102,241,0.4)' }}>
                        <BoltIcon />
                    </div>
                    <h1 style={{ fontSize: 28, fontWeight: 800, color: '#fff', margin: 0 }}>Create your account</h1>
                    <p style={{ color: '#94a3b8', fontSize: 14, marginTop: 6 }}>Start processing invoices in seconds</p>
                </div>

                {/* Card */}
                <div style={{ background: 'rgba(255,255,255,0.05)', backdropFilter: 'blur(20px)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.1)', padding: 32 }}>
                    {error && (
                        <div style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 10, padding: '12px 16px', marginBottom: 20, color: '#fca5a5', fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>
                        <div style={{ marginBottom: 16 }}>
                            <label style={labelStyle}>Full Name</label>
                            <input type="text" name="name" required value={form.name} onChange={handleChange} placeholder="Your name" style={inputStyle} autoComplete="name" />
                        </div>
                        <div style={{ marginBottom: 16 }}>
                            <label style={labelStyle}>Email address</label>
                            <input type="email" name="email" required value={form.email} onChange={handleChange} placeholder="you@company.com" style={inputStyle} autoComplete="email" />
                        </div>
                        <div style={{ marginBottom: 16 }}>
                            <label style={labelStyle}>Password</label>
                            <input type="password" name="password" required value={form.password} onChange={handleChange} placeholder="Min. 6 characters" style={inputStyle} autoComplete="new-password" />
                        </div>
                        <div style={{ marginBottom: 24 }}>
                            <label style={labelStyle}>Confirm Password</label>
                            <input type="password" name="confirm" required value={form.confirm} onChange={handleChange} placeholder="Repeat password" style={inputStyle} autoComplete="new-password" />
                        </div>

                        {/* Password strength indicator */}
                        {form.password && (
                            <div style={{ marginBottom: 20 }}>
                                <div style={{ display: 'flex', gap: 4 }}>
                                    {[0, 1, 2, 3].map(i => (
                                        <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: getStrengthColor(form.password, i) }} />
                                    ))}
                                </div>
                                <span style={{ fontSize: 11, color: '#64748b', marginTop: 4, display: 'block' }}>
                                    {getStrengthLabel(form.password)}
                                </span>
                            </div>
                        )}

                        <button type="submit" disabled={loading} style={btnStyle}>
                            {loading ? (
                                <span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                                    <span style={{ width: 16, height: 16, border: '2px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'spin 0.7s linear infinite', display: 'inline-block' }} />
                                    Creating account…
                                </span>
                            ) : 'Create Account →'}
                        </button>
                    </form>

                    <div style={{ marginTop: 20, textAlign: 'center', fontSize: 13, color: '#64748b' }}>
                        Already have an account?{' '}
                        <Link to="/login" style={{ color: '#818cf8', fontWeight: 600, textDecoration: 'none' }}>
                            Sign in
                        </Link>
                    </div>
                </div>
            </div>

            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
    );
}

function getStrength(pw) {
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    return score;
}
function getStrengthColor(pw, index) {
    const s = getStrength(pw);
    if (index >= s) return 'rgba(255,255,255,0.1)';
    if (s <= 1) return '#ef4444';
    if (s === 2) return '#f59e0b';
    if (s === 3) return '#3b82f6';
    return '#10b981';
}
function getStrengthLabel(pw) {
    const s = getStrength(pw);
    return ['Too weak', 'Weak', 'Fair', 'Strong', 'Very strong'][s] || '';
}

const labelStyle = { display: 'block', fontSize: 13, fontWeight: 600, color: '#e2e8f0', marginBottom: 6 };
const inputStyle = {
    width: '100%', padding: '12px 14px', borderRadius: 10,
    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
    color: '#f1f5f9', fontSize: 14, outline: 'none', boxSizing: 'border-box', fontFamily: 'inherit',
};
const btnStyle = {
    width: '100%', padding: '13px', borderRadius: 10, border: 'none', cursor: 'pointer',
    background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
    color: '#fff', fontWeight: 700, fontSize: 15, fontFamily: 'inherit',
    boxShadow: '0 4px 16px rgba(99,102,241,0.4)',
};
