import React, { useEffect, useState } from 'react';
import { getVendors, deleteVendor } from '../api';
import { Link } from 'react-router-dom';
import { useToast } from './Toast';

const fmtINR = (v) => v != null ? `₹${Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—';

const BuildingIcon = () => (
    <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
);
const TrashIcon = () => (
    <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
);

// ── Delete Confirmation Modal ──────────────────────────────────────────────
function DeleteModal({ vendor, onConfirm, onCancel, loading }) {
    const [deleteInvoices, setDeleteInvoices] = useState(false);

    return (
        <div className="modal-overlay" onClick={onCancel}>
            <div className="modal-box" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
                <div style={{ padding: '28px 28px 0' }}>
                    {/* Red warning icon */}
                    <div style={{ width: 52, height: 52, borderRadius: 14, background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                        <svg width="26" height="26" fill="none" viewBox="0 0 24 24" stroke="#ef4444" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                    </div>

                    <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>Delete Vendor</h3>
                    <p style={{ color: '#64748b', fontSize: 14, lineHeight: 1.6 }}>
                        You are about to delete <strong>{vendor.name}</strong>
                        {vendor.invoice_count > 0 && (
                            <>, which has <strong>{vendor.invoice_count} invoice{vendor.invoice_count !== 1 ? 's' : ''}</strong> linked to it</>
                        )}.
                    </p>

                    {/* What to do with invoices */}
                    {vendor.invoice_count > 0 && (
                        <div style={{ marginTop: 16 }}>
                            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 10 }}>What should happen to the linked invoices?</p>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {/* Keep invoices */}
                                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 14px', borderRadius: 10, border: `2px solid ${!deleteInvoices ? 'var(--primary)' : 'var(--border)'}`, cursor: 'pointer', background: !deleteInvoices ? 'rgba(129,140,248,0.1)' : 'transparent', transition: 'all 0.15s' }}>
                                    <input type="radio" checked={!deleteInvoices} onChange={() => setDeleteInvoices(false)} style={{ marginTop: 2 }} />
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: 13 }}>Keep invoices, remove vendor link</div>
                                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>Invoices remain but will show no vendor</div>
                                    </div>
                                </label>
                                {/* Delete invoices */}
                                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 14px', borderRadius: 10, border: `2px solid ${deleteInvoices ? '#ef4444' : 'var(--border)'}`, cursor: 'pointer', background: deleteInvoices ? 'rgba(239,68,68,0.1)' : 'transparent', transition: 'all 0.15s' }}>
                                    <input type="radio" checked={deleteInvoices} onChange={() => setDeleteInvoices(true)} style={{ marginTop: 2 }} />
                                    <div>
                                        <div style={{ fontWeight: 600, fontSize: 13, color: '#fda4af' }}>Delete vendor AND all {vendor.invoice_count} invoice{vendor.invoice_count !== 1 ? 's' : ''}</div>
                                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>Permanently removes all linked files. Cannot be undone.</div>
                                    </div>
                                </label>
                            </div>
                        </div>
                    )}
                </div>

                <div style={{ padding: '20px 28px 28px', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>Cancel</button>
                    <button
                        className="btn btn-danger"
                        onClick={() => onConfirm(deleteInvoices)}
                        disabled={loading}
                    >
                        {loading
                            ? <><span className="spinner" style={{ borderTopColor: 'white', borderColor: 'rgba(255,255,255,0.3)' }} />Deleting…</>
                            : `Delete ${deleteInvoices ? '+ Invoices' : 'Vendor'}`
                        }
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── Vendors Page ──────────────────────────────────────────────────────────
export default function Vendors() {
    const toast = useToast();
    const [vendors, setVendors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const fetchVendors = () =>
        getVendors()
            .then(res => setVendors(res.data))
            .catch(() => toast.error('Failed to load vendors'))
            .finally(() => setLoading(false));

    useEffect(() => { fetchVendors(); }, []);

    const filtered = vendors.filter(v =>
        !search || v.name?.toLowerCase().includes(search.toLowerCase())
    );

    const handleDelete = async (deleteInvoices) => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const res = await deleteVendor(deleteTarget.id, deleteInvoices);
            const { invoices_deleted, invoices_unlinked } = res.data;
            const detail = deleteInvoices
                ? (invoices_deleted > 0 ? ` (${invoices_deleted} invoice${invoices_deleted !== 1 ? 's' : ''} also deleted)` : '')
                : (invoices_unlinked > 0 ? ` (${invoices_unlinked} invoice${invoices_unlinked !== 1 ? 's' : ''} unlinked)` : '');
            toast.success(`Vendor "${deleteTarget.name}" deleted${detail}.`);
            setDeleteTarget(null);
            setLoading(true);
            fetchVendors();
        } catch (err) {
            toast.error('Delete failed: ' + (err.response?.data?.error || err.message));
        } finally {
            setDeleting(false);
        }
    };

    return (
        <>
            {/* Header */}
            <div className="page-header">
                <div>
                    <div className="page-title">Vendors</div>
                    <div className="page-subtitle">All vendor accounts detected from processed invoices</div>
                </div>
            </div>

            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 16, padding: '24px 32px 0' }}>
                <div className="card" style={{ padding: '16px 20px', textAlign: 'center' }}>
                    <div style={{ fontSize: 26, fontWeight: 800, color: 'var(--primary)' }}>{vendors.length}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>Total Vendors</div>
                </div>
                <div className="card" style={{ padding: '16px 20px', textAlign: 'center' }}>
                    <div style={{ fontSize: 26, fontWeight: 800, color: '#34d399' }}>
                        {fmtINR(vendors.reduce((s, v) => s + (v.total_value || 0), 0))}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>Total Invoice Value</div>
                </div>
                <div className="card" style={{ padding: '16px 20px', textAlign: 'center' }}>
                    <div style={{ fontSize: 26, fontWeight: 800, color: '#60a5fa' }}>
                        {vendors.reduce((s, v) => s + (v.invoice_count || 0), 0)}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4, textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>Total Invoices</div>
                </div>
            </div>

            {/* Table */}
            <div className="section">
                <div className="card">
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ position: 'relative', flex: 1, maxWidth: 300 }}>
                            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }}>
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                className="search-input"
                                placeholder="Search vendors…"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                            />
                        </div>
                        <span style={{ fontSize: 13, color: '#94a3b8', marginLeft: 'auto' }}>
                            {filtered.length} vendor{filtered.length !== 1 ? 's' : ''}
                        </span>
                    </div>

                    {loading ? (
                        <div style={{ padding: 60, textAlign: 'center', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                            <div className="spinner" />
                            Loading vendors…
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="empty-state">
                            <BuildingIcon />
                            <p style={{ fontWeight: 600, marginTop: 12 }}>No vendors found</p>
                            <p style={{ fontSize: 13, color: '#94a3b8' }}>Vendors are auto-created when invoices are processed.</p>
                        </div>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th>#</th>
                                        <th>Vendor Name</th>
                                        <th>Invoices</th>
                                        <th>Total Value (INR)</th>
                                        <th>Avg Value (INR)</th>
                                        <th>View</th>
                                        <th>Delete</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map((v, i) => (
                                        <tr key={v.id}>
                                            <td style={{ color: '#94a3b8', fontWeight: 600 }}>{i + 1}</td>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                    <div style={{ width: 34, height: 34, borderRadius: 8, background: `hsla(${(v.id * 47) % 360}, 70%, 50%, 0.1)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 14, color: `hsl(${(v.id * 47) % 360}, 80%, 75%)`, flexShrink: 0 }}>
                                                        {(v.name || '?')[0].toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div style={{ fontWeight: 600 }}>{v.name}</div>
                                                        {v.address && <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{v.address}</div>}
                                                    </div>
                                                </div>
                                            </td>
                                            <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{v.invoice_count}</td>
                                            <td style={{ fontWeight: 700 }}>{fmtINR(v.total_value)}</td>
                                            <td style={{ color: '#64748b' }}>
                                                {fmtINR(v.invoice_count > 0 ? v.total_value / v.invoice_count : 0)}
                                            </td>
                                            <td>
                                                <Link
                                                    to={`/?vendor=${v.id}`}
                                                    className="btn btn-ghost btn-sm"
                                                    style={{ fontSize: 12 }}
                                                >
                                                    View →
                                                </Link>
                                            </td>
                                            <td>
                                                <button
                                                    className="btn btn-ghost btn-icon"
                                                    style={{ color: '#ef4444' }}
                                                    title={`Delete ${v.name}`}
                                                    onClick={() => setDeleteTarget(v)}
                                                >
                                                    <TrashIcon />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Delete Modal */}
            {deleteTarget && (
                <DeleteModal
                    vendor={deleteTarget}
                    onConfirm={handleDelete}
                    onCancel={() => !deleting && setDeleteTarget(null)}
                    loading={deleting}
                />
            )}
        </>
    );
}
