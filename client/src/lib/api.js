export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

const SAAS_TOKEN_KEY = 'prop_platform_token';
const EXPLORE_TOKEN_KEY = 'prop_explore_token';

function getTokenKey() {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/explore')) {
    return EXPLORE_TOKEN_KEY;
  }
  return SAAS_TOKEN_KEY;
}

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(getTokenKey());
}

export function setToken(token) {
  if (typeof window === 'undefined') return;
  const key = getTokenKey();
  if (token) {
    localStorage.setItem(key, token);
  } else {
    localStorage.removeItem(key);
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!res.ok) {
    const err = new Error(
      (data && (data.error || data.message)) || `Request failed (${res.status})`
    );
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  register: (name, email, password) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),

  exploreLogin: (email, password) =>
    request('/api/public/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  exploreRegister: (name, email, password, role = 'tenant') =>
    request('/api/public/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role }),
    }),

  exploreGoogleLogin: (credential, role = 'tenant') =>
    request('/api/public/google', {
      method: 'POST',
      body: JSON.stringify({ credential, role }),
    }),

  getMe: () => request('/api/auth/me'),

  changePassword: (current_password, new_password) =>
    request('/api/auth/password', {
      method: 'PATCH',
      body: JSON.stringify({ current_password, new_password }),
    }),

  rateMaintenance: (id, rating, feedback) =>
    request(`/api/maintenance/${id}/rating`, {
      method: 'POST',
      body: JSON.stringify({ rating, feedback }),
    }),

  getDashboard: () => request('/api/dashboard'),

  getProperties: () => request('/api/properties'),

  getPublicProperties: () => request('/api/public/properties'),

  createProperty: (data) =>
    request('/api/properties', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateProperty: (id, data) =>
    request(`/api/properties/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  deleteProperty: (id) =>
    request(`/api/properties/${id}`, {
      method: 'DELETE',
    }),

  getPropertyInquiries: () => request('/api/properties/inquiries'),

  submitPropertyInquiry: (propertyId, data) =>
    request(`/api/properties/${propertyId}/inquire`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getMaintenance: () => request('/api/maintenance'),

  getUnits: () => request('/api/units'),

  getStaff: () => request('/api/staff'),

  createStaff: (data) =>
    request('/api/staff', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteStaff: (id) =>
    request(`/api/staff/${id}`, {
      method: 'DELETE',
    }),

  createMaintenance: ({ property_id, unit_id, issue_description, image_data }) =>
    request('/api/maintenance', {
      method: 'POST',
      body: JSON.stringify({
        property_id,
        ...(unit_id ? { unit_id: Number(unit_id) } : {}),
        issue_description,
        ...(image_data ? { image_data } : {}),
      }),
    }),

  assignMaintenance: (id, staff_id) =>
    request(`/api/maintenance/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ staff_id: Number(staff_id) }),
    }),

  updateMaintenanceStatus: (id, status) =>
    request(`/api/maintenance/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getAmenities: () => request('/api/amenities'),

  createBooking: ({
    amenity_id,
    property_id,
    booking_date,
    check_in_time,
    check_out_time,
  }) =>
    request('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        amenity_id,
        property_id,
        booking_date,
        check_in_time,
        check_out_time,
      }),
    }),

  checkInBooking: (id) =>
    request(`/api/bookings/${id}/checkin`, { method: 'PATCH' }),

  checkOutBooking: (id) =>
    request(`/api/bookings/${id}/checkout`, { method: 'PATCH' }),

  cancelBooking: (id) =>
    request(`/api/bookings/${id}/cancel`, { method: 'PATCH' }),

  getTenants: () => request('/api/tenants'),

  createTenant: (data) =>
    request('/api/tenants', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteTenant: (id) =>
    request(`/api/tenants/${id}`, {
      method: 'DELETE',
    }),

  getOwners: () => request('/api/admin/owners'),

  createOwner: (data) =>
    request('/api/admin/owners', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteOwner: (id) =>
    request(`/api/admin/owners/${id}`, {
      method: 'DELETE',
    }),

  createUnit: (data) =>
    request('/api/units', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  createTenancy: (data) =>
    request('/api/tenancies', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  createAmenity: (data) =>
    request('/api/amenities', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateAmenityStatus: (id, availability_status) =>
    request(`/api/amenities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ availability_status }),
    }),

  getNotifications: () => request('/api/notifications'),

  markNotificationRead: (id) =>
    request(`/api/notifications/${id}/read`, { method: 'PATCH' }),

  markAllNotificationsRead: () =>
    request('/api/notifications/read-all', { method: 'POST' }),

  getInvoices: () => request('/api/payments/invoices'),

  createInvoice: (data) =>
    request('/api/payments/invoices', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  payInvoice: (id, idempotencyKey, payload = {}) =>
    request(`/api/payments/invoices/${id}/pay`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: JSON.stringify(payload),
    }),

  getStaffPayouts: () => request('/api/payments/staff-payouts'),

  createStaffPayout: (data) =>
    request('/api/payments/staff-payouts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  payStaffPayout: (id, payload = {}) =>
    request(`/api/payments/staff-payouts/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  exportStaffPayoutsCsv: async () => {
    const token = getToken();
    const res = await fetch(`${API_URL}/api/payments/staff-payouts/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error(`Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'staff-payment-report.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  getAnalytics: () => request('/api/analytics'),

  exportAnalyticsCsv: async () => {
    const token = getToken();
    const res = await fetch(`${API_URL}/api/analytics/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new Error(`Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'maintenance-analytics.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
