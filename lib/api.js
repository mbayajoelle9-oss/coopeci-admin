'use client';
import axios from 'axios';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://coopeci-dc-backend.onrender.com/api';

export const api = axios.create({ baseURL: BASE_URL, timeout: 20000, headers: { 'Content-Type': 'application/json' } });

const store = {
  get access() { return typeof window !== 'undefined' ? localStorage.getItem('coopeci_admin_access') : null; },
  get refresh() { return typeof window !== 'undefined' ? localStorage.getItem('coopeci_admin_refresh') : null; },
  setAccess(t) { if (typeof window !== 'undefined') localStorage.setItem('coopeci_admin_access', t || ''); },
};

let onExpired = () => {};
export function setOnExpired(fn) { onExpired = fn; }

api.interceptors.request.use((config) => {
  const t = store.access;
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

let refreshing = null;
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const isAuthCall = original?.url?.includes('/auth/');
    if (status === 401 && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        if (!refreshing) {
          const rt = store.refresh;
          if (!rt) throw new Error('no refresh');
          refreshing = axios.post(`${BASE_URL}/auth/refresh-token`, { refreshToken: rt })
            .then((r) => r.data.accessToken).finally(() => { refreshing = null; });
        }
        const newAccess = await refreshing;
        store.setAccess(newAccess);
        original.headers.Authorization = `Bearer ${newAccess}`;
        return api(original);
      } catch (e) {
        onExpired();
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  },
);

export function errorMessage(err, fallback = 'Une erreur est survenue.') {
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.response?.data?.details?.length) return err.response.data.details[0].message;
  if (err?.message === 'Network Error') return "Connexion au serveur impossible (vérifiez l'API et le CORS).";
  return fallback;
}

/** Ouvre un document PDF réglementaire (GET /documents/<path>) dans un nouvel onglet. */
export async function openDocument(path, params) {
  try {
    const { data } = await api.get(`/documents/${path}`, { params, responseType: 'blob' });
    window.open(URL.createObjectURL(data), '_blank');
  } catch (err) {
    let msg = errorMessage(err, "Impression impossible.");
    try { if (err?.response?.data instanceof Blob) { const j = JSON.parse(await err.response.data.text()); if (j?.message) msg = j.message; } } catch (e) { /* corps non JSON */ }
    throw new Error(msg);
  }
}

/* API groupée */
export const AuthAPI = {
  login: (email, password) => api.post('/auth/admin/login', { email, password }),
  logout: () => api.post('/auth/logout'),
};
export const ReportAPI = {
  dashboard: () => api.get('/reports/dashboard'),
  par: () => api.get('/reports/par'),
  parBuckets: () => api.get('/reports/par-buckets'),
  liquidity: () => api.get('/reports/liquidity'),
  transactions: (params) => api.get('/reports/transactions', { params }),
  agents: () => api.get('/reports/agents'),
};
export const AccountingAPI = {
  pending: () => api.get('/accounting/pending-transfer'),
  agentCashPending: () => api.get('/accounting/agent-cash-pending'),
  transfers: () => api.get('/accounting/transfers'),
  recordTransfer: (payload) => api.post('/accounting/transfer', payload),
  chartOfAccounts: () => api.get('/accounting/chart-of-accounts'),
  journal: (params) => api.get('/accounting/journal', { params }),
  ledger: (code) => api.get(`/accounting/ledger/${code}`),
  trialBalance: () => api.get('/accounting/trial-balance'),
  balanceSheet: () => api.get('/accounting/balance-sheet'),
  incomeStatement: () => api.get('/accounting/income-statement'),
  bankAccounts: () => api.get('/accounting/bank-accounts'),
  bankAccountStatement: (id) => api.get(`/accounting/bank-accounts/${id}/statement`),
  printBankAccountStatement: (id) => api.get(`/accounting/bank-accounts/${id}/statement/print`, { responseType: 'blob' }),
  addBankAccount: (payload) => api.post('/accounting/bank-accounts', payload),
  updateBankAccount: (id, payload) => api.put(`/accounting/bank-accounts/${id}`, payload),
  confirmTransfer: (id) => api.post(`/accounting/transfer/${id}/confirm`),
  printBankStatement: () => api.get('/accounting/bank-statement/print', { responseType: 'blob' }),
  printStatement: (type) => api.get(`/accounting/statements/${type}/print`, { responseType: 'blob' }),
};
export const ShareCapitalAPI = {
  overview: () => api.get('/share-capital'),
  memberSummary: (memberId) => api.get(`/share-capital/member/${memberId}`),
  subscribe: (payload) => api.post('/share-capital/subscribe', payload),
  reimburse: (payload) => api.post('/share-capital/reimburse', payload),
  printCertificate: (id) => api.get(`/share-capital/${id}/certificate`, { responseType: 'blob' }),
};
export const SettingsAPI = {
  get: () => api.get('/admin/settings'),
  update: (payload) => api.put('/admin/settings', payload),
};
export const GovernanceAPI = {
  auditLogs: (params) => api.get('/governance/audit-logs', { params }),
  exportAuditLogs: (params) => api.get('/governance/audit-logs/export', { params, responseType: 'blob' }),
  exportAuditLogsPdf: (params) => api.get('/governance/audit-logs/export-pdf', { params, responseType: 'blob' }),
  consolidation: () => api.get('/governance/consolidation'),
};
export const MembersAPI = {
  list: (q = '', status = '', page = 1) => api.get('/members', { params: { q, status, page, limit: 20 } }),
  stats: () => api.get('/members/stats'),
  detail: (id) => api.get(`/members/${id}`),
  register: (payload) => api.post('/members/register', payload),
  update: (id, payload) => api.put(`/members/${id}`, payload),
  deactivate: (id) => api.post(`/members/${id}/deactivate`),
  resetPassword: (id) => api.post(`/members/${id}/reset-password`),
  history: (id) => api.get(`/transactions/member/${id}`),
  fiche: (id) => api.get(`/members/${id}/fiche`, { responseType: 'blob' }),
};
export const NotificationAPI = {
  list: () => api.get('/notifications'),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};
export const CreditAPI = {
  applications: (status = '', page = 1) => api.get('/credits/applications', { params: { status, page, limit: 20 } }),
  applicationDetail: (id) => api.get(`/credits/applications/${id}`),
  create: (payload) => api.post('/credits/applications', payload),
  updateStatus: (id, payload) => api.put(`/credits/applications/${id}/status`, payload),
  disburse: (id, payload) => api.post(`/credits/applications/${id}/disburse`, payload),
  detail: (id) => api.get(`/credits/${id}`),
  printContract: (id) => api.get(`/credits/${id}/contract/print`, { responseType: 'blob' }),
  byApplication: (appId) => api.get(`/credits/by-application/${appId}`),
  byMember: (memberId) => api.get(`/credits/member/${memberId}`),
};
export const CommitteeAPI = {
  pending: () => api.get('/committee/pending'),
  vote: (id, decision, comment) => api.post(`/committee/applications/${id}/vote`, { decision, comment }),
  votes: (id) => api.get(`/committee/applications/${id}/votes`),
};
export const TxAPI = {
  pending: (type) => api.get('/transactions/pending', { params: { type, limit: 50 } }),
  confirmDeposit: (reference) => api.post('/transactions/deposit/confirm', { reference }),
  validateWithdrawal: (id, approve) => api.put(`/transactions/withdrawal/validate/${id}`, { approve }),
  receipt: (reference) => api.get(`/transactions/${reference}/receipt`, { responseType: 'blob' }),
};
export const UsersAPI = {
  list: () => api.get('/admin/users'),
  detail: (id) => api.get(`/admin/users/${id}`),
  create: (payload) => api.post('/admin/users', payload),
  update: (id, payload) => api.put(`/admin/users/${id}`, payload),
  remove: (id) => api.delete(`/admin/users/${id}`),
};
export const CashOpsAPI = {
  list: (status) => api.get('/cash/sensitive-operations', { params: { status } }),
  create: (payload) => api.post('/cash/sensitive-operations', payload),
  approve: (id) => api.post(`/cash/sensitive-operations/${id}/approve`),
  reject: (id, reason) => api.post(`/cash/sensitive-operations/${id}/reject`, { reason }),
  dailyReport: (date) => api.get('/cash/daily-report', { params: { date }, responseType: 'blob' }),
};
export const CreditProductAPI = {
  list: (all) => api.get('/credit-products', { params: { all } }),
  create: (payload) => api.post('/credit-products', payload),
  update: (id, payload) => api.put(`/credit-products/${id}`, payload),
};
export const ReconciliationAPI = {
  import: (file) => { const fd = new FormData(); fd.append('file', file); return api.post('/accounting/reconciliation/import', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); },
};
export const EmployeeAPI = {
  upload: (file) => { const fd = new FormData(); fd.append('file', file); return api.post('/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); },
  documents: (userId) => api.get(`/employees/${userId}/documents`),
  addDocument: (userId, docType, file) => { const fd = new FormData(); fd.append('docType', docType); fd.append('file', file); return api.post(`/employees/${userId}/documents`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }); },
  removeDocument: (userId, docId) => api.delete(`/employees/${userId}/documents/${docId}`),
  fiche: (userId) => api.get(`/employees/${userId}/fiche`, { responseType: 'blob' }),
};
