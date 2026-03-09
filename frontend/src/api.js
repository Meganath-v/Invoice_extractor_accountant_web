import axios from 'axios';

export const BASE_URL = import.meta.env.VITE_API_URL
    ? import.meta.env.VITE_API_URL.replace('/api', '')
    : '';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api',
    timeout: 60000,
});

api.interceptors.response.use(
    res => res,
    err => {
        console.error('[API Error]', err.response?.data || err.message);
        return Promise.reject(err);
    }
);

// ── Upload ───────────────────────────────────────────────────────────────
export const uploadInvoice = (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
};

export const uploadBatch = (files) => {
    const formData = new FormData();
    files.forEach(f => formData.append('files', f));
    return api.post('/upload/batch', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
};

// ── Invoices ─────────────────────────────────────────────────────────────
export const getInvoices = (params = {}) => api.get('/invoices', { params });
export const getInvoice = (id) => api.get(`/invoices/${id}`);
export const updateInvoice = (id, data) => api.put(`/invoices/${id}`, data);
export const deleteInvoice = (id) => api.delete(`/invoices/${id}`);
export const checkDuplicate = (inv_no) => api.get('/invoices/check-duplicate', { params: { invoice_number: inv_no } });

// ── Stats & Analytics ────────────────────────────────────────────────────
export const getStats = () => api.get('/invoices/stats');
export const getMonthly = () => api.get('/analytics/monthly');
export const getByVendor = () => api.get('/analytics/by-vendor');
export const getByStatus = () => api.get('/analytics/by-status');

// ── Export ───────────────────────────────────────────────────────────────
export const exportCSV = () => api.get('/invoices/export/csv', { responseType: 'blob' });
export const exportExcel = () => api.get('/invoices/export/excel', { responseType: 'blob' });

// ── Audit Logs ───────────────────────────────────────────────────────────
export const getInvoiceLogs = (id) => api.get(`/invoices/${id}/logs`);

// ── Vendors ──────────────────────────────────────────────────────────────
export const getVendors = () => api.get('/vendors');
export const getVendor = (id) => api.get(`/vendors/${id}`);
export const deleteVendor = (id, deleteInvoices = false) =>
    api.delete(`/vendors/${id}?delete_invoices=${deleteInvoices}`);

export default api;

