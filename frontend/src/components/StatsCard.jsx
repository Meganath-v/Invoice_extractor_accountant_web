import React from 'react';

const COLORS = {
    indigo: { icon: 'indigo', card: 'indigo' },
    green: { icon: 'green', card: 'green' },
    amber: { icon: 'amber', card: 'amber' },
    red: { icon: 'red', card: 'red' },
    blue: { icon: 'blue', card: 'blue' },
};

export default function StatsCard({ label, value, icon, color = 'indigo', subLabel }) {
    const c = COLORS[color] || COLORS.indigo;
    return (
        <div className={`stat-card ${c.card}`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <div className="stat-label" style={{ marginTop: 0, color: 'var(--text-secondary)' }}>{label}</div>
                    <div className="stat-value" style={{ marginTop: 4 }}>{value ?? '—'}</div>
                    {subLabel && (
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 6, fontWeight: 500 }}>{subLabel}</div>
                    )}
                </div>
                <div className={`stat-icon ${c.icon}`} style={{ marginBottom: 0 }}>{icon}</div>
            </div>
        </div>
    );
}
