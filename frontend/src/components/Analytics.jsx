import React, { useEffect, useState } from 'react';
import {
    AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { getStats, getMonthly, getByVendor, getByStatus } from '../api';
import { useToast } from './Toast';

const STATUS_COLORS = {
    PROCESSED: '#10b981',
    REVIEW_REQUIRED: '#f59e0b',
    FAILED: '#ef4444',
    PROCESSING: '#6366f1',
    PENDING: '#94a3b8',
};

const fmtINR = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const fmtMonth = (m) => {
    const [y, mo] = (m || '').split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[(parseInt(mo) - 1)] + ' ' + (y || '');
};

// Custom tooltip
const ChartTooltip = ({ active, payload, label, moneyKey }) => {
    if (!active || !payload?.length) return null;
    return (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', boxShadow: 'var(--shadow-md)', fontSize: 13 }}>
            <div style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text-primary)' }}>{label}</div>
            {payload.map((p, i) => (
                <div key={i} style={{ color: p.color, marginTop: 2 }}>
                    {p.name}: <strong>{moneyKey === p.dataKey ? fmtINR(p.value) : p.value}</strong>
                </div>
            ))}
        </div>
    );
};

// Section wrapper
const ChartCard = ({ title, subtitle, children }) => (
    <div className="card" style={{ padding: 24 }}>
        <div style={{ marginBottom: 20 }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>{title}</div>
            {subtitle && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{subtitle}</div>}
        </div>
        {children}
    </div>
);

export default function Analytics() {
    const toast = useToast();
    const [stats, setStats] = useState(null);
    const [monthly, setMonthly] = useState([]);
    const [vendors, setVendors] = useState([]);
    const [byStatus, setByStatus] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([getStats(), getMonthly(), getByVendor(), getByStatus()])
            .then(([s, m, v, bs]) => {
                setStats(s.data);
                setMonthly(m.data.map(r => ({ ...r, month: fmtMonth(r.month) })));
                setVendors(v.data.slice(0, 8));
                setByStatus(bs.data);
            })
            .catch(() => toast.error('Failed to load analytics'))
            .finally(() => setLoading(false));
    }, []);

    if (loading) return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 400, gap: 12 }}>
            <div className="spinner" />
            <span style={{ color: 'var(--text-secondary)' }}>Loading analytics…</span>
        </div>
    );

    return (
        <>
            {/* Page Header */}
            <div className="page-header">
                <div>
                    <div className="page-title">Analytics & Reports</div>
                    <div className="page-subtitle">Invoice processing insights and trends</div>
                </div>
            </div>

            <div className="section">
                {/* KPI Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, marginBottom: 24 }}>
                    {[
                        { label: 'Total Invoices', value: stats?.total_invoices, color: '#6366f1' },
                        { label: 'Total Value', value: fmtINR(stats?.total_value_inr), color: '#10b981' },
                        { label: 'Average Value', value: fmtINR(stats?.average_value_inr), color: '#3b82f6' },
                        { label: 'Vendors', value: stats?.total_vendors, color: '#f59e0b' },
                        { label: 'Processed', value: stats?.by_status?.PROCESSED, color: '#10b981' },
                        { label: 'Needs Review', value: stats?.by_status?.REVIEW_REQUIRED, color: '#f59e0b' },
                    ].map(k => (
                        <div key={k.label} className="card" style={{ padding: '16px 20px', textAlign: 'center' }}>
                            <div style={{ fontSize: 22, fontWeight: 800, color: k.color }}>{k.value ?? '—'}</div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>{k.label}</div>
                        </div>
                    ))}
                </div>

                {/* Charts Row 1 */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 20 }}>
                    {/* Monthly Volume */}
                    <ChartCard title="Monthly Invoice Volume" subtitle="Count of invoices uploaded per month">
                        <ResponsiveContainer width="100%" height={240}>
                            <AreaChart data={monthly} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
                                <defs>
                                    <linearGradient id="grad1" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                                <Tooltip content={<ChartTooltip />} />
                                <Area type="monotone" dataKey="count" name="Invoices" stroke="#6366f1" fill="url(#grad1)" strokeWidth={2} dot={{ fill: '#6366f1', r: 3 }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </ChartCard>

                    {/* Monthly Value */}
                    <ChartCard title="Monthly Invoice Value (INR)" subtitle="Total invoice value per month">
                        <ResponsiveContainer width="100%" height={240}>
                            <AreaChart data={monthly} margin={{ top: 4, right: 4, bottom: 4, left: 4 }}>
                                <defs>
                                    <linearGradient id="grad2" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                                        <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                                <Tooltip content={<ChartTooltip moneyKey="total" />} />
                                <Area type="monotone" dataKey="total" name="Value (INR)" stroke="#10b981" fill="url(#grad2)" strokeWidth={2} dot={{ fill: '#10b981', r: 3 }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </ChartCard>
                </div>

                {/* Charts Row 2 */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                    {/* Top Vendors */}
                    <ChartCard title="Top Vendors by Value" subtitle="Total value processed per vendor (INR)">
                        <ResponsiveContainer width="100%" height={260}>
                            <BarChart data={vendors} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 80 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                                <YAxis type="category" dataKey="vendor" tick={{ fontSize: 11 }} width={76} />
                                <Tooltip content={<ChartTooltip moneyKey="total_value" />} />
                                <Bar dataKey="total_value" name="Total Value" fill="#6366f1" radius={[0, 4, 4, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </ChartCard>

                    {/* Status Distribution */}
                    <ChartCard title="Status Distribution" subtitle="Invoice count by processing status">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 32 }}>
                            <ResponsiveContainer width={200} height={200}>
                                <PieChart>
                                    <Pie
                                        data={byStatus}
                                        dataKey="count"
                                        nameKey="status"
                                        cx="50%" cy="50%"
                                        innerRadius={55}
                                        outerRadius={85}
                                        paddingAngle={3}
                                    >
                                        {byStatus.map((entry) => (
                                            <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#94a3b8'} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        formatter={(v, n) => [v, n]}
                                        contentStyle={{ borderRadius: 10, fontSize: 13 }}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {byStatus.map(s => (
                                    <div key={s.status} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: STATUS_COLORS[s.status] || '#94a3b8', flexShrink: 0 }} />
                                        <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>{s.status}</span>
                                        <span style={{ marginLeft: 'auto', fontWeight: 700, color: 'var(--text-primary)' }}>{s.count}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </ChartCard>
                </div>
            </div>
        </>
    );
}
