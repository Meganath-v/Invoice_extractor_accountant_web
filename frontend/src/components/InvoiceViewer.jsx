import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  getInvoice,
  updateInvoice,
  deleteInvoice,
  getInvoiceLogs,
} from "../api";
import { BASE_URL } from "../api";
import { useToast } from "./Toast";

// ── Icons ─────────────────────────────────────────────────────────────────
const ArrowLeft = () => (
  <svg
    width="16"
    height="16"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M10 19l-7-7m0 0l7-7m-7 7h18"
    />
  </svg>
);
const TrashIcon = () => (
  <svg
    width="16"
    height="16"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
    />
  </svg>
);

const LOG_STYLES = {
  INFO: { bg: "#eff6ff", color: "#1d4ed8" },
  WARNING: { bg: "#fffbeb", color: "#a16207" },
  ERROR: { bg: "#fef2f2", color: "#b91c1c" },
};

function DeleteModal({ onConfirm, onCancel, loading }) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: "28px 28px 0" }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: "#fef2f2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <svg
              width="24"
              height="24"
              fill="none"
              viewBox="0 0 24 24"
              stroke="#ef4444"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </div>
          <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>
            Delete This Invoice?
          </h3>
          <p style={{ color: "#64748b", fontSize: 14 }}>
            This will permanently delete the invoice and its uploaded file. This
            cannot be undone.
          </p>
        </div>
        <div
          style={{
            padding: "20px 28px 28px",
            display: "flex",
            gap: 10,
            justifyContent: "flex-end",
          }}
        >
          <button
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Deleting…" : "Delete Invoice"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── InvoiceViewer ──────────────────────────────────────────────────────────
export default function InvoiceViewer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [invoice, setInvoice] = useState(null);
  const [formData, setFormData] = useState({});
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activePane, setActivePane] = useState("form"); // 'form' | 'items' | 'logs'

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [invRes, logsRes] = await Promise.all([
        getInvoice(id),
        getInvoiceLogs(id),
      ]);
      setInvoice(invRes.data);
      setFormData(invRes.data);
      setLogs(logsRes.data);
    } catch {
      toast.error("Failed to load invoice.");
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...formData,
        total_amount: parseFloat(formData.total_amount) || 0,
        tax_amount: parseFloat(formData.tax_amount) || 0,
        subtotal: parseFloat(formData.subtotal) || 0,
        status: "PROCESSED",
      };
      await updateInvoice(id, payload);
      toast.success("Invoice saved and marked as Processed!");
      navigate("/");
    } catch (err) {
      toast.error("Save failed: " + (err.response?.data?.error || err.message));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteInvoice(id);
      toast.success(`Invoice #${id} deleted.`);
      navigate("/");
    } catch (err) {
      toast.error(
        "Delete failed: " + (err.response?.data?.error || err.message),
      );
      setDeleting(false);
      setShowDelete(false);
    }
  };

  if (loading)
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            border: "3px solid #e2e8f0",
            borderTopColor: "#6366f1",
            borderRadius: "50%",
            animation: "spin 0.7s linear infinite",
          }}
        />
        <p style={{ color: "#64748b" }}>Loading invoice…</p>
      </div>
    );
  if (!invoice)
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <p style={{ fontWeight: 600, fontSize: 18 }}>Invoice not found</p>
        <button className="btn btn-secondary" onClick={() => navigate("/")}>
          <ArrowLeft />
          Back
        </button>
      </div>
    );

  const fileUrl = `${BASE_URL}/uploads/${invoice.original_filename}`;
  const isPDF = invoice.original_filename?.toLowerCase().endsWith(".pdf");
  const warnLogs = logs.filter((l) => l.level === "WARNING");
  const lineItems = invoice.items || [];
  const fmtINR = (v) =>
    v != null
      ? `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : "—";

  const PANES = [
    { key: "form", label: "Extracted Data" },
    { key: "items", label: `Line Items (${lineItems.length})` },
    { key: "logs", label: `Audit Log (${logs.length})` },
  ];

  return (
    <>
      {/* Header */}
      <div className="page-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => navigate("/")}
              style={{ padding: "4px 8px" }}
            >
              <ArrowLeft />
            </button>
            <div className="page-title">Review Invoice #{invoice.id}</div>
            <span
              className={`badge ${invoice.status}`}
              style={{ marginLeft: 4 }}
            >
              <span className="badge-dot" />
              {invoice.status === "REVIEW_REQUIRED"
                ? "Review Required"
                : invoice.status.charAt(0) +
                invoice.status.slice(1).toLowerCase()}
            </span>
          </div>
          <div className="page-subtitle" style={{ paddingLeft: 40 }}>
            {invoice.original_filename} · uploaded{" "}
            {new Date(invoice.created_at).toLocaleString("en-IN")}
          </div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button
            className="btn btn-ghost btn-sm"
            style={{ color: "#ef4444" }}
            onClick={() => setShowDelete(true)}
          >
            <TrashIcon />
            Delete
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => navigate("/")}
          >
            Cancel
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <>
                <span className="spinner" style={{ width: 14, height: 14 }} />
                Saving…
              </>
            ) : (
              "✓ Save & Approve"
            )}
          </button>
        </div>
      </div>

      {/* Two-panel layout */}
      <div
        style={{
          display: "flex",
          height: "calc(100vh - 81px)",
          overflow: "hidden",
        }}
      >
        {/* LEFT: Document viewer */}
        <div
          style={{
            flex: 1,
            background: "#f1f5f9",
            borderRight: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              padding: "12px 16px",
              background: "#fff",
              borderBottom: "1px solid var(--border)",
              fontSize: 12,
              color: "#64748b",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <svg
              width="14"
              height="14"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
            Original Document
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              style={{
                marginLeft: "auto",
                color: "#6366f1",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Open ↗
            </a>
          </div>
          <div
            style={{
              flex: 1,
              overflow: "auto",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 16,
            }}
          >
            {isPDF ? (
              <iframe
                src={fileUrl}
                title="Invoice PDF"
                style={{
                  width: "100%",
                  height: "100%",
                  border: "none",
                  borderRadius: 8,
                  boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
                }}
              />
            ) : (
              <img
                src={fileUrl}
                alt="Invoice"
                style={{
                  maxWidth: "100%",
                  height: "auto",
                  borderRadius: 8,
                  boxShadow: "0 4px 24px rgba(0,0,0,0.12)",
                }}
              />
            )}
          </div>
        </div>

        {/* RIGHT: Panes */}
        <div
          style={{
            width: 440,
            display: "flex",
            flexDirection: "column",
            background: "var(--surface-2)",
          }}
        >
          {/* Tabs */}
          <div
            style={{
              display: "flex",
              borderBottom: "1px solid var(--border)",
              background: "#fff",
            }}
          >
            {PANES.map((p) => (
              <button
                key={p.key}
                onClick={() => setActivePane(p.key)}
                style={{
                  flex: 1,
                  padding: "11px 0",
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: 12,
                  background: "transparent",
                  color: activePane === p.key ? "var(--primary)" : "#64748b",
                  borderBottom:
                    activePane === p.key
                      ? "2px solid var(--primary)"
                      : "2px solid transparent",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  transition: "all 0.15s",
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: 20 }}>
            {/* ── Extracted Data ── */}
            {activePane === "form" && (
              <>
                {warnLogs.length > 0 ? (
                  <div
                    className="validation-alert warning"
                    style={{ marginBottom: 16 }}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 13,
                        color: "#92400e",
                        marginBottom: 6,
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <svg
                        width="14"
                        height="14"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                        />
                      </svg>
                      Validation Warnings
                    </div>
                    <ul
                      style={{
                        margin: 0,
                        paddingLeft: 18,
                        fontSize: 12,
                        color: "#92400e",
                        lineHeight: 1.7,
                      }}
                    >
                      {warnLogs.map((l, i) => (
                        <li key={i}>{l.message}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div
                    className="validation-alert success"
                    style={{
                      marginBottom: 16,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#166534",
                    }}
                  >
                    <svg
                      width="16"
                      height="16"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    All fields extracted without issues
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Vendor Name</label>
                  <input
                    type="text"
                    name="vendor_name"
                    className="form-input"
                    value={formData.vendor_name || ""}
                    onChange={handleChange}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Invoice Number</label>
                  <input
                    type="text"
                    name="invoice_number"
                    className="form-input"
                    value={formData.invoice_number || ""}
                    onChange={handleChange}
                    placeholder="e.g. INV-2024-001"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Invoice Date</label>
                  <input
                    type="date"
                    name="date"
                    className="form-input"
                    value={formData.date ? formData.date.split("T")[0] : ""}
                    onChange={handleChange}
                  />
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                  }}
                >
                  <div className="form-group">
                    <label className="form-label">Subtotal (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="subtotal"
                      className="form-input"
                      value={formData.subtotal || ""}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tax (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      name="tax_amount"
                      className="form-input"
                      value={formData.tax_amount || ""}
                      onChange={handleChange}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Total Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    name="total_amount"
                    className="form-input"
                    value={formData.total_amount || ""}
                    onChange={handleChange}
                    style={{ fontWeight: 700, fontSize: 16 }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Currency</label>
                  <select
                    name="currency"
                    className="form-input form-select"
                    value={formData.currency || "INR"}
                    onChange={handleChange}
                  >
                    <option value="INR">INR – Indian Rupee</option>
                    <option value="USD">USD – US Dollar</option>
                    <option value="EUR">EUR – Euro</option>
                    <option value="GBP">GBP – British Pound</option>
                  </select>
                </div>

                {/* Notes */}
                <div className="form-group">
                  <label className="form-label">Reviewer Notes</label>
                  <textarea
                    name="notes"
                    className="form-input"
                    rows={3}
                    style={{ resize: "vertical", fontFamily: "inherit" }}
                    value={formData.notes || ""}
                    onChange={handleChange}
                    placeholder="Add any notes or comments about this invoice…"
                  />
                </div>

                {invoice.currency === "INR" && (
                  <div
                    style={{
                      padding: "10px 14px",
                      background: "#f0f9ff",
                      border: "1px solid #bae6fd",
                      borderRadius: 10,
                      fontSize: 12,
                      color: "#0369a1",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 16,
                    }}
                  >
                    <svg
                      width="14"
                      height="14"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    All amounts stored in <strong>INR</strong>. Foreign currency
                    is auto-converted at live rates.
                  </div>
                )}

                <button
                  className="btn btn-primary"
                  style={{ width: "100%" }}
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <span
                        className="spinner"
                        style={{ width: 14, height: 14 }}
                      />
                      Saving…
                    </>
                  ) : (
                    "✓ Save & Approve Invoice"
                  )}
                </button>
              </>
            )}

            {/* ── Line Items ── */}
            {activePane === "items" && (
              <div>
                <p style={{ fontSize: 12, color: "#94a3b8", marginBottom: 16 }}>
                  Line items extracted automatically from the invoice table.
                  {lineItems.length === 0 &&
                    " No items detected — the invoice may not have a structured table."}
                </p>
                {lineItems.length > 0 ? (
                  <div style={{ overflowX: "auto" }}>
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 13,
                      }}
                    >
                      <thead>
                        <tr style={{ background: "#f8fafc" }}>
                          {["Description", "Qty", "Unit Price", "Total"].map(
                            (h) => (
                              <th
                                key={h}
                                style={{
                                  padding: "8px 10px",
                                  textAlign:
                                    h === "Description" ? "left" : "right",
                                  fontWeight: 600,
                                  fontSize: 11,
                                  color: "#64748b",
                                  borderBottom: "2px solid #e2e8f0",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.3px",
                                }}
                              >
                                {h}
                              </th>
                            )
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {lineItems.map((item, i) => (
                          <tr
                            key={i}
                            style={{ borderBottom: "1px solid #f1f5f9" }}
                          >
                            <td
                              style={{
                                padding: "9px 10px",
                                color: "#0f172a",
                                fontWeight: 500,
                              }}
                            >
                              {item.description}
                            </td>
                            <td
                              style={{
                                padding: "9px 10px",
                                textAlign: "right",
                                color: "#475569",
                              }}
                            >
                              {item.quantity ?? "—"}
                            </td>
                            <td
                              style={{
                                padding: "9px 10px",
                                textAlign: "right",
                                color: "#475569",
                              }}
                            >
                              {item.unit_price != null
                                ? fmtINR(item.unit_price)
                                : "—"}
                            </td>
                            <td
                              style={{
                                padding: "9px 10px",
                                textAlign: "right",
                                fontWeight: 700,
                                color: "#0f172a",
                              }}
                            >
                              {fmtINR(item.total_price)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr style={{ background: "#f8fafc" }}>
                          <td
                            colSpan={3}
                            style={{
                              padding: "9px 10px",
                              fontWeight: 700,
                              fontSize: 12,
                              color: "#64748b",
                              textTransform: "uppercase",
                            }}
                          >
                            Subtotal
                          </td>
                          <td
                            style={{
                              padding: "9px 10px",
                              textAlign: "right",
                              fontWeight: 800,
                              color: "#6366f1",
                            }}
                          >
                            {fmtINR(
                              lineItems.reduce(
                                (s, i) => s + (i.total_price || 0),
                                0,
                              ),
                            )}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : (
                  <div
                    style={{
                      textAlign: "center",
                      color: "#94a3b8",
                      padding: "40px 20px",
                    }}
                  >
                    <svg
                      width="40"
                      height="40"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      style={{ margin: "0 auto 12px", opacity: 0.4 }}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <p style={{ fontWeight: 600 }}>No line items detected</p>
                  </div>
                )}
              </div>
            )}

            {/* ── Audit Log ── */}
            {activePane === "logs" && (
              <div>
                <p style={{ fontSize: 12, color: "#94a3b8", marginBottom: 16 }}>
                  Full processing history for this invoice
                </p>
                {logs.length === 0 ? (
                  <div
                    style={{
                      textAlign: "center",
                      color: "#94a3b8",
                      padding: 40,
                    }}
                  >
                    No events recorded
                  </div>
                ) : (
                  logs.map((log, i) => {
                    const s = LOG_STYLES[log.level] || LOG_STYLES.INFO;
                    return (
                      <div
                        key={i}
                        className="log-item"
                        style={{
                          padding: "12px 0",
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        <span
                          className="log-event-badge"
                          style={{
                            background: s.bg,
                            color: s.color,
                            padding: "4px 8px",
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            display: "inline-block",
                            marginBottom: 8,
                          }}
                        >
                          {log.event}
                        </span>
                        <div style={{ flex: 1 }}>
                          <p
                            style={{
                              fontSize: 13,
                              color: "#334155",
                              margin: 0,
                            }}
                          >
                            {log.message}
                          </p>
                          <p
                            style={{
                              fontSize: 11,
                              color: "#94a3b8",
                              marginTop: 4,
                            }}
                          >
                            {new Date(log.created_at).toLocaleString("en-IN")}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showDelete && (
        <DeleteModal
          onConfirm={handleDelete}
          onCancel={() => !deleting && setShowDelete(false)}
          loading={deleting}
        />
      )}
    </>
  );
}
