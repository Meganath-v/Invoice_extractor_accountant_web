import React, { useEffect, useState, useMemo } from 'react';
import { getInvoices, uploadInvoice, uploadBatch, deleteInvoice, getStats, exportCSV, exportExcel } from '../api';
import UploadArea from './UploadArea';
import StatsCard from './StatsCard';
import { Link, useLocation } from 'react-router-dom';
import { useToast } from './Toast';

const STATUS_TABS = ['ALL', 'PROCESSED', 'REVIEW_REQUIRED', 'FAILED'];

// ── Icons ─────────────────────────────────────────────────────────────────
const TrashIcon = () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
);
const EyeIcon = () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
);
const DownloadIcon = () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
);
const SearchIcon = () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
);
const UploadBatchIcon = () => (
    <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
    </svg>
);

// ── Delete Confirmation Modal ──────────────────────────────────────────────
function DeleteModal({ invoice, onConfirm, onCancel, loading }) {
    return (
        <div className="modal-overlay" onClick={onCancel}>
            <div className="modal-box" onClick={e => e.stopPropagation()}>
                <div style={{ padding: '28px 28px 0' }}>
                    <div style={{ width: 52, height: 52, borderRadius: 12, background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                        <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="#ef4444" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    </div>
                    <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Delete Invoice</h3>
                    <p style={{ color: '#64748b', fontSize: 14 }}>
                        Are you sure you want to delete invoice <strong>#{invoice.id}</strong>
                        {invoice.vendor_name ? ` (${invoice.vendor_name})` : ''}?
                        This will also remove the uploaded file. <strong>This cannot be undone.</strong>
                    </p>
                </div>
                <div style={{ padding: '20px 28px 28px', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                    <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>Cancel</button>
                    <button className="btn btn-danger" onClick={onConfirm} disabled={loading}>
                        {loading ? <><span className="spinner" style={{ borderTopColor: 'white', borderColor: 'rgba(255,255,255,0.3)' }} />Deleting…</> : 'Yes, Delete'}
                    </button>
                </div>
            </div>
        </div>
    );
}


// ── Dashboard ──────────────────────────────────────────────────────────────
export default function Dashboard() {
    const toast = useToast();
    const location = useLocation();

    const [invoices, setInvoices] = useState([]);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState('');
    const [activeTab, setActiveTab] = useState('ALL');
    const [search, setSearch] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [batchResult, setBatchResult] = useState(null);
    const [selectedRows, setSelectedRows] = useState(new Set());
    const [bulkDeleting, setBulkDeleting] = useState(false);

    // Pick up ?vendor= from URL (set by Vendors page link)
    const vendorFilter = new URLSearchParams(location.search).get('vendor');

    const refresh = async () => {
        try {
            const params = {};
            if (vendorFilter) params.vendor_id = vendorFilter;
            const [invRes, statsRes] = await Promise.all([
                getInvoices(params),
                getStats()
            ]);
            setInvoices(invRes.data.invoices || invRes.data);
            setStats(statsRes.data);
        } catch {
            toast.error('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { refresh(); }, [vendorFilter]);

    // Client-side filtering
    const filtered = useMemo(() => {
        return invoices.filter(inv => {
            const matchTab = activeTab === 'ALL' || inv.status === activeTab;
            const q = search.toLowerCase();
            const matchSearch = !q ||
                inv.vendor_name?.toLowerCase().includes(q) ||
                inv.invoice_number?.toLowerCase().includes(q) ||
                String(inv.id).includes(q);
            const matchFrom = !dateFrom || (inv.date && inv.date >= dateFrom);
            const matchTo = !dateTo || (inv.date && inv.date <= dateTo);
            return matchTab && matchSearch && matchFrom && matchTo;
        });
    }, [invoices, activeTab, search, dateFrom, dateTo]);


    // ── Single Delete ──
    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await deleteInvoice(deleteTarget.id);
            toast.success(`Invoice #${deleteTarget.id} deleted.`);
            setDeleteTarget(null);
            await refresh();
        } catch (err) {
            toast.error('Delete failed: ' + (err.response?.data?.error || err.message));
        } finally {
            setDeleting(false);
        }
    };

    // ── Bulk Delete ──
    const handleBulkDelete = async () => {
        if (!selectedRows.size) return;
        if (!window.confirm(`Delete ${selectedRows.size} invoice(s)? This cannot be undone.`)) return;
        setBulkDeleting(true);
        let done = 0;
        for (const id of selectedRows) {
            try { await deleteInvoice(id); done++; } catch { /* skip */ }
        }
        toast.success(`Deleted ${done} invoice(s).`);
        setSelectedRows(new Set());
        await refresh();
        setBulkDeleting(false);
    };

    const toggleRow = (id) => {
        setSelectedRows(prev => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    };
    const toggleAll = () => {
        setSelectedRows(prev =>
            prev.size === filtered.length
                ? new Set()
                : new Set(filtered.map(i => i.id))
        );
    };

    // ── Export ──
    const handleExport = async (type) => {
        setExporting(true);
        try {
            const isExcel = type === 'excel';
            const res = isExcel ? await exportExcel() : await exportCSV();
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `invoices_${Date.now()}.${isExcel ? 'xlsx' : 'csv'}`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            toast.success(`${isExcel ? 'Excel' : 'CSV'} exported!`);
        } catch {
            toast.error('Export failed.');
        } finally {
            setExporting(false);
        }
    };

    const fmtAmount = (v) => v != null
        ? `₹${Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : '—';

    return (
        <>
            {/* ── Header ── */}
            <div className="page-header">
                <div>
                    <div className="page-title">Invoice Dashboard</div>
                    <div className="page-subtitle">Manage, review & export extracted invoice data</div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                    {selectedRows.size > 0 && (
                        <button className="btn btn-danger btn-sm" onClick={handleBulkDelete} disabled={bulkDeleting}>
                            <TrashIcon />
                            {bulkDeleting ? 'Deleting…' : `Delete ${selectedRows.size}`}
                        </button>
                    )}
                    <button className="btn btn-success" onClick={() => handleExport('csv')} disabled={exporting}>
                        <DownloadIcon />
                        {exporting ? 'Exporting…' : 'Export CSV'}
                    </button>
                    <button className="btn btn-primary" onClick={() => handleExport('excel')} disabled={exporting}>
                        <DownloadIcon />
                        {exporting ? 'Exporting…' : 'Export Excel'}
                    </button>
                </div>
            </div>

            {/* ── Stats ── */}
            <div className="stats-grid">
                <StatsCard label="Total Invoices" value={stats?.total_invoices ?? '…'} color="indigo"
                    icon={<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>} />
                <StatsCard label="Total Value (INR)" value={stats ? `₹${Number(stats.total_value_inr).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : '…'} color="green"
                    subLabel={`Avg: ₹${Number(stats?.average_value_inr ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
                    icon={<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
                <StatsCard label="Needs Review" value={stats?.by_status?.REVIEW_REQUIRED ?? '…'} color="amber"
                    icon={<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>} />
                <StatsCard label="Processed" value={stats?.by_status?.PROCESSED ?? '…'} color="blue"
                    icon={<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
                <StatsCard label="Failed" value={stats?.by_status?.FAILED ?? '…'} color="red"
                    icon={<svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
            </div>


            {/* ── Recent Invoices Table ── */}
            <div className="section" style={{ paddingTop: 24 }}>
                <div className="card">
                    {/* Toolbar */}
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ fontWeight: 700, fontSize: 16 }}>Recent Invoices</div>
                        <Link to="/invoices" className="btn btn-ghost btn-sm" style={{ color: 'var(--primary)' }}>View All Invoices &rarr;</Link>
                    </div>

                    {/* Table */}
                    {loading ? (
                        <div className="empty-state">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center' }}>
                                <div className="spinner" style={{ width: 20, height: 20 }} />
                                Loading invoices…
                            </div>
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="empty-state">
                            <svg className="empty-state-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                            <p style={{ fontWeight: 600, fontSize: 15 }}>No invoices found</p>
                            <p style={{ fontSize: 13, marginTop: 4 }}>{invoices.length > 0 ? 'Adjust your filters.' : 'Upload your first invoice.'}</p>
                        </div>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table className="data-table">
                                <thead>
                                    <tr>
                                        <th style={{ width: 40 }}>
                                            <input type="checkbox" checked={selectedRows.size === filtered.length && filtered.length > 0} onChange={toggleAll} style={{ cursor: 'pointer' }} />
                                        </th>
                                        <th style={{ width: 50 }}>#</th>
                                        <th>Vendor</th>
                                        <th>Invoice No.</th>
                                        <th>Date</th>
                                        <th>Total (INR)</th>
                                        <th>Status</th>
                                        <th style={{ width: 90 }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.slice(0, 5).map(inv => (
                                        <tr key={inv.id} style={selectedRows.has(inv.id) ? { background: 'rgba(129,140,248,0.1)' } : {}}>
                                            <td>
                                                <input type="checkbox" checked={selectedRows.has(inv.id)} onChange={() => toggleRow(inv.id)} style={{ cursor: 'pointer' }} />
                                            </td>
                                            <td style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{inv.id}</td>
                                            <td style={{ fontWeight: 600 }}>{inv.vendor_name || <span style={{ color: 'var(--text-muted)' }}>Unknown</span>}</td>
                                            <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{inv.invoice_number || <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                                            <td>{inv.date || <span style={{ color: 'var(--text-muted)' }}>—</span>}</td>
                                            <td style={{ fontWeight: 700 }}>{fmtAmount(inv.total_amount)}</td>
                                            <td>
                                                <span className={`badge ${inv.status}`}>
                                                    <span className="badge-dot" />
                                                    {inv.status === 'REVIEW_REQUIRED' ? 'Review' : inv.status.charAt(0) + inv.status.slice(1).toLowerCase()}
                                                </span>
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', gap: 6 }}>
                                                    <Link to={`/invoices/${inv.id}`} className="btn btn-ghost btn-icon" title="Review"><EyeIcon /></Link>
                                                    <button className="btn btn-ghost btn-icon" style={{ color: '#ef4444' }} title="Delete" onClick={() => setDeleteTarget(inv)}><TrashIcon /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}


                </div>
            </div>

            {deleteTarget && (
                <DeleteModal invoice={deleteTarget} onConfirm={handleDelete} onCancel={() => !deleting && setDeleteTarget(null)} loading={deleting} />
            )}
        </>
    );
}
