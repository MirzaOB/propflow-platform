require('dotenv').config();

const test = require('node:test');
const assert = require('node:assert/strict');
const { pool, initDb } = require('./db');
const { app } = require('./index');

let server;
let baseUrl;
const createdMaintenanceIds = [];
const createdBookingIds = [];
const createdUnitIds = [];
const createdAmenityIds = [];
const createdUserIds = [];
const createdInvoiceIds = [];
const createdPayoutIds = [];
const createdInquiryIds = [];

test.before(async () => {
  await initDb();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (createdBookingIds.length > 0) {
    await pool.query(`DELETE FROM amenity_bookings WHERE id = ANY($1::int[])`, [
      createdBookingIds,
    ]);
  }
  if (createdMaintenanceIds.length > 0) {
    await pool.query(`DELETE FROM maintenance_requests WHERE request_id = ANY($1::int[])`, [
      createdMaintenanceIds,
    ]);
  }
  if (createdAmenityIds.length > 0) {
    await pool.query(`DELETE FROM amenities WHERE id = ANY($1::int[])`, [createdAmenityIds]);
  }
  if (createdUnitIds.length > 0) {
    await pool.query(`DELETE FROM units WHERE id = ANY($1::int[])`, [createdUnitIds]);
  }
  if (createdInvoiceIds.length > 0) {
    await pool.query(`DELETE FROM rent_invoices WHERE id = ANY($1::int[])`, [createdInvoiceIds]);
  }
  if (createdPayoutIds.length > 0) {
    await pool.query(`DELETE FROM staff_payouts WHERE id = ANY($1::int[])`, [createdPayoutIds]);
  }
  if (createdInquiryIds.length > 0) {
    await pool.query(`DELETE FROM property_inquiries WHERE id = ANY($1::int[])`, [createdInquiryIds]);
  }
  if (createdUserIds.length > 0) {
    await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [createdUserIds]);
  }
  await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
  await pool.end();
});

async function login(email, password = 'password123') {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Expected 200 login for ${email}`);
  return res.json();
}

test('Auth login and /api/auth/me work for demo users', async () => {
  const { token, user } = await login('tenant@demo.com');
  assert.ok(token);
  assert.equal(user.email, 'tenant@demo.com');
  assert.equal(user.role, 'tenant');

  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(meRes.status, 200);
  const meData = await meRes.json();
  assert.equal(meData.user.email, 'tenant@demo.com');

  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Public Signup',
      email: `public-${Date.now()}@gmail.com`,
      password: 'password123',
      role: 'owner',
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  createdUserIds.push(regData.user.id);
  assert.equal(regData.user.role, 'tenant');
});

test('Units and staff endpoints return seeded ERD records', async () => {
  const { token } = await login('tenant@demo.com');
  const unitsRes = await fetch(`${baseUrl}/api/units`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(unitsRes.status, 200);
  const units = await unitsRes.json();
  assert.ok(units.some((u) => u.unit_number === 'Unit 101' && u.tenant_name === 'Demo Tenant'));
  assert.ok(units.some((u) => u.unit_number === 'Unit 102'));

  const staffRes = await fetch(`${baseUrl}/api/staff`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(staffRes.status, 200);
  const staff = await staffRes.json();
  assert.ok(staff.some((s) => s.email === 'staff@demo.com'));
});

test('Maintenance lifecycle, unit default, and staff assignment complete within 2s', async () => {
  const { token: tenantToken } = await login('tenant@demo.com');
  const { token: staffToken, user: staffUser } = await login('staff@demo.com');

  const start = Date.now();
  const createRes = await fetch(`${baseUrl}/api/maintenance`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
    },
    body: JSON.stringify({ issue_description: 'Test leaky faucet in unit 101' }),
  });
  const createElapsed = Date.now() - start;
  assert.equal(createRes.status, 201);
  assert.ok(createElapsed < 2000, `Create took ${createElapsed}ms (>= 2000ms)`);

  const created = await createRes.json();
  createdMaintenanceIds.push(created.request_id);
  assert.equal(created.status, 'Pending');
  assert.equal(created.unit_number, 'Unit 101');
  assert.equal(created.resolution_date, null);

  const tenantPatchRes = await fetch(`${baseUrl}/api/maintenance/${created.request_id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
    },
    body: JSON.stringify({ status: 'In Progress' }),
  });
  assert.equal(tenantPatchRes.status, 403);

  const assignRes = await fetch(`${baseUrl}/api/maintenance/${created.request_id}/assign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${staffToken}`,
    },
    body: JSON.stringify({ staff_id: staffUser.id }),
  });
  assert.equal(assignRes.status, 200);
  const assigned = await assignRes.json();
  assert.equal(assigned.assigned_staff_id, staffUser.id);
  assert.equal(assigned.assigned_staff_name, staffUser.name);

  const progressRes = await fetch(`${baseUrl}/api/maintenance/${created.request_id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${staffToken}`,
    },
    body: JSON.stringify({ status: 'In Progress' }),
  });
  assert.equal(progressRes.status, 200);
  const inProgress = await progressRes.json();
  assert.equal(inProgress.status, 'In Progress');
  assert.equal(inProgress.resolution_date, null);

  const completeRes = await fetch(`${baseUrl}/api/maintenance/${created.request_id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${staffToken}`,
    },
    body: JSON.stringify({ status: 'Completed' }),
  });
  assert.equal(completeRes.status, 200);
  const completed = await completeRes.json();
  assert.equal(completed.status, 'Completed');
  assert.ok(completed.resolution_date, 'resolution_date should be set when Completed');
});

test('Amenity booking rejects overlapping slots with 409 and supports check-in/out within 2s', async () => {
  const { token } = await login('tenant@demo.com');

  const amenitiesRes = await fetch(`${baseUrl}/api/amenities`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(amenitiesRes.status, 200);
  const amenities = await amenitiesRes.json();
  assert.ok(amenities.length >= 3);
  const amenityId = amenities[0].id;

  const bookingDate = '2099-12-31';

  const t0 = Date.now();
  const firstRes = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      amenity_id: amenityId,
      booking_date: bookingDate,
      check_in_time: '10:00',
      check_out_time: '11:00',
    }),
  });
  const elapsed = Date.now() - t0;
  assert.equal(firstRes.status, 201);
  assert.ok(elapsed < 2000, `Booking took ${elapsed}ms (>= 2000ms)`);
  const firstBooking = await firstRes.json();
  createdBookingIds.push(firstBooking.id);
  assert.equal(firstBooking.status, 'Booked');

  const overlapRes = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      amenity_id: amenityId,
      booking_date: bookingDate,
      check_in_time: '10:30',
      check_out_time: '11:30',
    }),
  });
  assert.equal(overlapRes.status, 409);

  const nonOverlapRes = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      amenity_id: amenityId,
      booking_date: bookingDate,
      check_in_time: '11:00',
      check_out_time: '12:00',
    }),
  });
  assert.equal(nonOverlapRes.status, 201);
  const secondBooking = await nonOverlapRes.json();
  createdBookingIds.push(secondBooking.id);

  const checkinRes = await fetch(`${baseUrl}/api/bookings/${firstBooking.id}/checkin`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(checkinRes.status, 200);
  const checkedIn = await checkinRes.json();
  assert.equal(checkedIn.status, 'Checked In');
  assert.ok(checkedIn.checked_in_at, 'checked_in_at should be recorded');

  const checkoutRes = await fetch(`${baseUrl}/api/bookings/${firstBooking.id}/checkout`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(checkoutRes.status, 200);
  const checkedOut = await checkoutRes.json();
  assert.equal(checkedOut.status, 'Checked Out');
  assert.ok(checkedOut.checked_in_at, 'checked_in_at should be preserved');
  assert.ok(checkedOut.checked_out_at, 'checked_out_at should be recorded');

  const refreshedAmenities = await (
    await fetch(`${baseUrl}/api/amenities`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  ).json();
  const bookedEntry = refreshedAmenities
    .find((a) => a.id === amenityId)
    ?.bookings.find((b) => b.id === firstBooking.id);
  assert.ok(bookedEntry?.checked_in_at && bookedEntry?.checked_out_at);
});

test('Dashboard and SSE /api/events endpoints respond cleanly', async () => {
  const { token } = await login('tenant@demo.com');
  const dashRes = await fetch(`${baseUrl}/api/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(dashRes.status, 200);
  const dash = await dashRes.json();
  assert.equal(typeof dash.maintenance.pending, 'number');
  assert.equal(typeof dash.maintenance.completionRate, 'number');
  assert.ok(
    dash.maintenance.avgResolutionHours === null ||
      typeof dash.maintenance.avgResolutionHours === 'number'
  );
  assert.equal(typeof dash.bookings.active, 'number');

  const controller = new AbortController();
  const sseRes = await fetch(`${baseUrl}/api/events`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: controller.signal,
  });
  assert.equal(sseRes.status, 200);
  assert.ok(sseRes.headers.get('content-type')?.includes('text/event-stream'));

  const reader = sseRes.body.getReader();
  const { value } = await reader.read();
  const text = new TextDecoder().decode(value);
  assert.ok(text.includes(': connected'));
  controller.abort();
});

test('Booking cancel and Owner CRUD (units, tenancies, amenities) work end-to-end', async () => {
  const { token: tenantToken, user: tenantUser } = await login('tenant@demo.com');
  const { token: ownerToken } = await login('owner@demo.com');

  const tenantsRes = await fetch(`${baseUrl}/api/tenants`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(tenantsRes.status, 200);
  const tenants = await tenantsRes.json();
  assert.ok(tenants.some((t) => t.email === 'tenant@demo.com'));

  const unitRes = await fetch(`${baseUrl}/api/units`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({ unit_number: `Unit-Test-${Date.now()}`, floor: 2 }),
  });
  assert.equal(unitRes.status, 201);
  const unit = await unitRes.json();
  createdUnitIds.push(unit.id);

  const tenancyRes = await fetch(`${baseUrl}/api/tenancies`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({ unit_id: unit.id, user_id: tenantUser.id }),
  });
  assert.equal(tenancyRes.status, 201);

  const amenityRes = await fetch(`${baseUrl}/api/amenities`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({ amenity_name: `Sauna-${Date.now()}` }),
  });
  assert.equal(amenityRes.status, 201);
  const amenity = await amenityRes.json();
  createdAmenityIds.push(amenity.id);
  assert.equal(amenity.availability_status, 'Available');

  const bookRes = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
    },
    body: JSON.stringify({
      amenity_id: amenity.id,
      booking_date: '2099-12-30',
      check_in_time: '09:00',
      check_out_time: '10:00',
    }),
  });
  assert.equal(bookRes.status, 201);
  const booking = await bookRes.json();
  createdBookingIds.push(booking.id);

  const cancelRes = await fetch(`${baseUrl}/api/bookings/${booking.id}/cancel`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tenantToken}` },
  });
  assert.equal(cancelRes.status, 200);
  const cancelled = await cancelRes.json();
  assert.equal(cancelled.status, 'Cancelled');

  const maintPatchRes = await fetch(`${baseUrl}/api/amenities/${amenity.id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({ availability_status: 'Maintenance' }),
  });
  assert.equal(maintPatchRes.status, 200);

  const blockedBookRes = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
    },
    body: JSON.stringify({
      amenity_id: amenity.id,
      booking_date: '2099-12-30',
      check_in_time: '10:00',
      check_out_time: '11:00',
    }),
  });
  assert.equal(blockedBookRes.status, 400);
});

test('Notifications, rent invoice idempotent payment, and analytics/CSV export work end-to-end', async () => {
  const { token: tenantToken } = await login('tenant@demo.com');
  const { token: ownerToken } = await login('owner@demo.com');

  const unitsRes = await fetch(`${baseUrl}/api/units`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  const units = await unitsRes.json();
  const unit101 = units.find((u) => u.unit_number === 'Unit 101');
  assert.ok(unit101);

  const createInvRes = await fetch(`${baseUrl}/api/payments/invoices`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      unit_id: unit101.id,
      amount_cents: 125000,
      due_date: '2099-12-31',
    }),
  });
  assert.equal(createInvRes.status, 201);
  const invoice = await createInvRes.json();
  createdInvoiceIds.push(invoice.id);
  assert.equal(invoice.status, 'Pending');

  const notifRes = await fetch(`${baseUrl}/api/notifications`, {
    headers: { Authorization: `Bearer ${tenantToken}` },
  });
  assert.equal(notifRes.status, 200);
  const notifData = await notifRes.json();
  assert.ok(notifData.unreadCount >= 1);
  const invNotif = notifData.notifications.find(
    (n) => n.linked_type === 'invoice' && n.linked_id === invoice.id
  );
  assert.ok(invNotif);

  const readRes = await fetch(`${baseUrl}/api/notifications/${invNotif.id}/read`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${tenantToken}` },
  });
  assert.equal(readRes.status, 200);
  assert.equal((await readRes.json()).is_read, true);

  const readAllRes = await fetch(`${baseUrl}/api/notifications/read-all`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tenantToken}` },
  });
  assert.equal(readAllRes.status, 200);

  const failPayRes = await fetch(`${baseUrl}/api/payments/invoices/${invoice.id}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
    },
    body: JSON.stringify({ payment_method: 'CARD', simulate_outcome: 'FAILED' }),
  });
  assert.equal(failPayRes.status, 402);

  const idemKey = `test-pay-${Date.now()}`;
  const payRes = await fetch(`${baseUrl}/api/payments/invoices/${invoice.id}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
      'Idempotency-Key': idemKey,
    },
    body: JSON.stringify({ payment_method: 'CARD', simulate_outcome: 'SUCCESS' }),
  });
  assert.equal(payRes.status, 200);
  const paid = await payRes.json();
  assert.equal(paid.status, 'Paid');
  assert.equal(paid.payment_method, 'CARD');
  assert.ok(paid.payment_ref?.startsWith('SIM-'));

  const replayRes = await fetch(`${baseUrl}/api/payments/invoices/${invoice.id}/pay`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tenantToken}`,
      'Idempotency-Key': idemKey,
    },
  });
  assert.equal(replayRes.status, 200);
  assert.equal((await replayRes.json()).payment_ref, paid.payment_ref);

  const doublePayRes = await fetch(`${baseUrl}/api/payments/invoices/${invoice.id}/pay`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${tenantToken}`,
      'Idempotency-Key': `${idemKey}-different`,
    },
  });
  assert.equal(doublePayRes.status, 409);

  const analyticsRes = await fetch(`${baseUrl}/api/analytics`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(analyticsRes.status, 200);
  const analytics = await analyticsRes.json();
  assert.equal(typeof analytics.sla.slaRate, 'number');
  assert.ok(Array.isArray(analytics.amenityUsage));
  assert.ok(analytics.revenue.collected_cents >= 125000);

  const csvRes = await fetch(`${baseUrl}/api/analytics/export`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.headers.get('content-type')?.includes('text/csv'));
  const csvText = await csvRes.text();
  assert.ok(csvText.startsWith('request_id,unit_number,status,created_date,resolution_date'));
});

test('Maintenance request supports image attachments via /api/uploads', async () => {
  const { token: tenantToken } = await login('tenant@demo.com');
  const tinyPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const res = await fetch(`${baseUrl}/api/maintenance`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
    },
    body: JSON.stringify({
      issue_description: 'Window latch broken with photo proof',
      image_data: tinyPng,
    }),
  });
  assert.equal(res.status, 201);
  const created = await res.json();
  createdMaintenanceIds.push(created.request_id);
  assert.ok(created.attachment_url?.startsWith('/api/uploads/maint-'));

  const imgRes = await fetch(`${baseUrl}${created.attachment_url}`);
  assert.equal(imgRes.status, 200);
});

test('Owner can create and delete staff members via /api/staff', async () => {
  const { token: ownerToken } = await login('owner@demo.com');
  const { token: tenantToken } = await login('tenant@demo.com');

  const email = `staff-test-${Date.now()}@demo.com`;
  const forbiddenRes = await fetch(`${baseUrl}/api/staff`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
    },
    body: JSON.stringify({ name: 'Blocked Staff', email }),
  });
  assert.equal(forbiddenRes.status, 403);

  const createRes = await fetch(`${baseUrl}/api/staff`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      name: 'New Staff Member',
      email,
      upi_id: 'newstaff@okaxis',
      bank_account: 'ACCT-9988',
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.role, 'staff');
  assert.equal(created.upi_id, 'newstaff@okaxis');
  assert.equal(created.bank_account, 'ACCT-9988');

  const delRes = await fetch(`${baseUrl}/api/staff/${created.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(delRes.status, 200);
});

test('Owner can issue and pay staff payouts via sandbox gateway', async () => {
  const { token: ownerToken } = await login('owner@demo.com');
  const { token: staffToken, user: staffUser } = await login('staff@demo.com');
  const { token: tenantToken } = await login('tenant@demo.com');

  const forbiddenRes = await fetch(`${baseUrl}/api/payments/staff-payouts`, {
    headers: { Authorization: `Bearer ${tenantToken}` },
  });
  assert.equal(forbiddenRes.status, 403);

  const createRes = await fetch(`${baseUrl}/api/payments/staff-payouts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      staff_id: staffUser.id,
      amount_cents: 50000,
      note: 'Monthly maintenance payout',
    }),
  });
  assert.equal(createRes.status, 201);
  const payout = await createRes.json();
  createdPayoutIds.push(payout.id);
  assert.equal(payout.status, 'Pending');

  const staffListRes = await fetch(`${baseUrl}/api/payments/staff-payouts`, {
    headers: { Authorization: `Bearer ${staffToken}` },
  });
  assert.equal(staffListRes.status, 200);
  assert.ok((await staffListRes.json()).some((p) => p.id === payout.id));

  const failPayRes = await fetch(`${baseUrl}/api/payments/staff-payouts/${payout.id}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({ payment_method: 'UPI', simulate_outcome: 'FAILED' }),
  });
  assert.equal(failPayRes.status, 402);

  const payRes = await fetch(`${baseUrl}/api/payments/staff-payouts/${payout.id}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({ payment_method: 'CASH', simulate_outcome: 'SUCCESS' }),
  });
  assert.equal(payRes.status, 200);
  const paid = await payRes.json();
  assert.equal(paid.status, 'Paid');
  assert.equal(paid.payment_method, 'CASH');
  assert.ok(paid.payment_ref?.startsWith('CASH-'));

  const exportRes = await fetch(`${baseUrl}/api/payments/staff-payouts/export`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(exportRes.status, 200);
  assert.ok(exportRes.headers.get('content-type')?.includes('text/csv'));
  const reportCsv = await exportRes.text();
  assert.ok(reportCsv.startsWith('payout_id,staff_name,staff_email,upi_id,bank_account'));

  const doublePayRes = await fetch(`${baseUrl}/api/payments/staff-payouts/${payout.id}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({ payment_method: 'UPI', simulate_outcome: 'SUCCESS' }),
  });
  assert.equal(doublePayRes.status, 409);
});

test('Properties listing includes owner contact details and accepts Rent/Buy inquiries', async () => {
  const { token: tenantToken } = await login('tenant@demo.com');
  const { token: ownerToken } = await login('owner@demo.com');

  const propsRes = await fetch(`${baseUrl}/api/properties`, {
    headers: { Authorization: `Bearer ${tenantToken}` },
  });
  assert.equal(propsRes.status, 200);
  const props = await propsRes.json();
  assert.ok(props.length >= 3);
  assert.ok(props[0].owner_email && props[0].owner_name);

  const inqRes = await fetch(`${baseUrl}/api/properties/${props[0].id}/inquire`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tenantToken}`,
    },
    body: JSON.stringify({
      inquiry_type: 'Buy',
      message: 'Interested in buying this property.',
    }),
  });
  assert.equal(inqRes.status, 201);
  const inquiry = await inqRes.json();
  createdInquiryIds.push(inquiry.id);
  assert.equal(inquiry.inquiry_type, 'Buy');

  const listInqRes = await fetch(`${baseUrl}/api/properties/inquiries`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(listInqRes.status, 200);
  assert.ok((await listInqRes.json()).some((i) => i.id === inquiry.id));
});

test('Multi-tenant owner_id isolation and Super Admin owner management work end-to-end', async () => {
  const { token: adminToken } = await login('admin@demo.com');
  const { token: ownerToken } = await login('owner@demo.com');

  const [adminUnitsRes, adminMaintRes, adminInvRes, adminAnalyticsRes] = await Promise.all([
    fetch(`${baseUrl}/api/units`, { headers: { Authorization: `Bearer ${adminToken}` } }),
    fetch(`${baseUrl}/api/maintenance`, { headers: { Authorization: `Bearer ${adminToken}` } }),
    fetch(`${baseUrl}/api/payments/invoices`, { headers: { Authorization: `Bearer ${adminToken}` } }),
    fetch(`${baseUrl}/api/analytics`, { headers: { Authorization: `Bearer ${adminToken}` } }),
  ]);
  assert.equal(adminUnitsRes.status, 403);
  assert.equal(adminMaintRes.status, 403);
  assert.equal(adminInvRes.status, 403);
  assert.equal(adminAnalyticsRes.status, 403);

  const forbiddenRes = await fetch(`${baseUrl}/api/admin/owners`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(forbiddenRes.status, 403);

  const ownerEmail = `isolated-owner-${Date.now()}@demo.com`;
  const createRes = await fetch(`${baseUrl}/api/admin/owners`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      name: 'Isolated Owner',
      email: ownerEmail,
      password: 'password123',
    }),
  });
  assert.equal(createRes.status, 201);
  const newOwner = await createRes.json();

  const { token: newOwnerToken } = await login(ownerEmail);
  const [unitsRes, maintRes, invRes, staffListRes, tenantsListRes] = await Promise.all([
    fetch(`${baseUrl}/api/units`, { headers: { Authorization: `Bearer ${newOwnerToken}` } }),
    fetch(`${baseUrl}/api/maintenance`, { headers: { Authorization: `Bearer ${newOwnerToken}` } }),
    fetch(`${baseUrl}/api/payments/invoices`, { headers: { Authorization: `Bearer ${newOwnerToken}` } }),
    fetch(`${baseUrl}/api/staff`, { headers: { Authorization: `Bearer ${newOwnerToken}` } }),
    fetch(`${baseUrl}/api/tenants`, { headers: { Authorization: `Bearer ${newOwnerToken}` } }),
  ]);
  assert.equal((await unitsRes.json()).length, 0);
  assert.equal((await maintRes.json()).length, 0);
  assert.equal((await invRes.json()).length, 0);
  assert.equal((await staffListRes.json()).length, 0);
  assert.equal((await tenantsListRes.json()).length, 0);

  const isoTenantEmail = `iso-tenant-${Date.now()}@demo.com`;
  const regTenantRes = await fetch(`${baseUrl}/api/tenants`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${newOwnerToken}`,
    },
    body: JSON.stringify({ name: 'Isolated Tenant', email: isoTenantEmail }),
  });
  assert.equal(regTenantRes.status, 201);
  const isoTenant = await regTenantRes.json();
  assert.equal(isoTenant.owner_id, newOwner.id);

  const demoOwnerTenants = await (
    await fetch(`${baseUrl}/api/tenants`, { headers: { Authorization: `Bearer ${ownerToken}` } })
  ).json();
  assert.ok(!demoOwnerTenants.some((t) => t.id === isoTenant.id));

  await fetch(`${baseUrl}/api/tenants/${isoTenant.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${newOwnerToken}` },
  });

  const delRes = await fetch(`${baseUrl}/api/admin/owners/${newOwner.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(delRes.status, 200);
});

test('Public properties endpoint hides exact price and owner contact details until signed in', async () => {
  const res = await fetch(`${baseUrl}/api/public/properties`);
  assert.equal(res.status, 200);
  const rows = await res.json();
  assert.ok(Array.isArray(rows) && rows.length > 0);
  const guestFirst = rows[0];
  assert.ok(guestFirst.name);
  assert.equal(guestFirst.owner_email, null);
  assert.equal(guestFirst.owner_phone, null);
  assert.equal(guestFirst.monthly_rent_cents, null);
  assert.equal(guestFirst.sale_price_cents, null);
  assert.ok(guestFirst.approx_rent_range || guestFirst.approx_sale_range);
  assert.equal(guestFirst.details_locked, true);

  const { token } = await login('owner@demo.com');
  const authRes = await fetch(`${baseUrl}/api/public/properties`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(authRes.status, 200);
  const authRows = await authRes.json();
  assert.ok(authRows[0].owner_email);
  assert.ok(authRows[0].monthly_rent_cents !== null || authRows[0].sale_price_cents !== null);
  assert.equal(authRows[0].details_locked, false);
});

test('Owner lists property with automatic WebP image conversion saved in DB and Super Admin can manage it', async () => {
  const { token: ownerToken } = await login('owner@demo.com');
  const { token: adminToken } = await login('admin@demo.com');
  const tinyPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const createRes = await fetch(`${baseUrl}/api/properties`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      name: `WebP Villa ${Date.now()}`,
      address: '900 WebP Way, Austin, TX',
      listing_type: 'Rent & Buy',
      monthly_rent_cents: 240000,
      sale_price_cents: 52000000,
      bedrooms: 3,
      bathrooms: 2,
      area_sqft: 1850,
      owner_phone: '+1 (555) 777-8899',
      description: 'Test property with automatic WebP conversion',
      images: [{ name: 'front.png', dataUrl: `data:image/png;base64,${tinyPngBase64}` }],
    }),
  });
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.ok(Array.isArray(created.images) && created.images.length === 1);
  assert.equal(created.images[0].mime_type, 'image/webp');
  assert.ok(created.images[0].filename.endsWith('.webp'));

  const imgRes = await fetch(`${baseUrl}${created.images[0].url}`);
  assert.equal(imgRes.status, 200);
  assert.ok(imgRes.headers.get('content-type')?.includes('image/webp'));

  const patchRes = await fetch(`${baseUrl}/api/properties/${created.id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${ownerToken}`,
    },
    body: JSON.stringify({
      name: `${created.name} Updated`,
      monthly_rent_cents: 260000,
    }),
  });
  assert.equal(patchRes.status, 200);
  const patched = await patchRes.json();
  assert.equal(patched.monthly_rent_cents, 260000);

  const { token: elenaToken, user: elenaUser } = await login('elena.owner@demo.com');
  const elenaPropsRes = await fetch(`${baseUrl}/api/properties`, {
    headers: { Authorization: `Bearer ${elenaToken}` },
  });
  assert.equal(elenaPropsRes.status, 200);
  const elenaProps = await elenaPropsRes.json();
  assert.ok(elenaProps.every((p) => Number(p.owner_id) === Number(elenaUser.id)));
  assert.ok(!elenaProps.some((p) => p.id === created.id));

  const crossPatchRes = await fetch(`${baseUrl}/api/properties/${created.id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${elenaToken}`,
    },
    body: JSON.stringify({ name: 'Hijacked' }),
  });
  assert.equal(crossPatchRes.status, 403);

  const delRes = await fetch(`${baseUrl}/api/properties/${created.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(delRes.status, 200);
});

test('Registration rejects fake, disposable, malformed, and non-existent email domains', async () => {
  const badEmails = [
    'not-an-email',
    'fake@mailinator.com',
    'fake@example.com',
    'fake@nonexistent-domain-xyz-99999.com',
  ];
  for (const badEmail of badEmails) {
    const res1 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', email: badEmail, password: 'password123' }),
    });
    assert.equal(res1.status, 400, `Expected 400 for ${badEmail} on /api/auth/register`);

    const res2 = await fetch(`${baseUrl}/api/public/register-owner`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Owner', email: badEmail, password: 'password123' }),
    });
    assert.equal(res2.status, 400, `Expected 400 for ${badEmail} on /api/public/register-owner`);
  }
});

test('Cross-owner IDOR protection blocks owners from mutating another owner resources', async () => {
  const { token: owner1Token } = await login('owner@demo.com');
  const { token: owner2Token } = await login('elena.owner@demo.com');

  const owner1Props = await (
    await fetch(`${baseUrl}/api/properties`, {
      headers: { Authorization: `Bearer ${owner1Token}` },
    })
  ).json();
  const owner1PropId = owner1Props[0]?.id;
  assert.ok(owner1PropId);

  const unitIdor = await fetch(`${baseUrl}/api/units`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${owner2Token}` },
    body: JSON.stringify({ property_id: owner1PropId, unit_number: 'IDOR-999' }),
  });
  assert.equal(unitIdor.status, 403);

  const amenityIdor = await fetch(`${baseUrl}/api/amenities`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${owner2Token}` },
    body: JSON.stringify({ property_id: owner1PropId, amenity_name: 'IDOR Pool' }),
  });
  assert.equal(amenityIdor.status, 403);
});

test('Completed maintenance rating updates analytics and user can change password', async () => {
  const { token: tenantToken } = await login('tenant@demo.com');
  const { token: ownerToken } = await login('owner@demo.com');

  const createRes = await fetch(`${baseUrl}/api/maintenance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
    body: JSON.stringify({ issue_description: `Rating test ${Date.now()}` }),
  });
  assert.equal(createRes.status, 201);
  const reqItem = await createRes.json();
  createdMaintenanceIds.push(reqItem.request_id);

  await fetch(`${baseUrl}/api/maintenance/${reqItem.request_id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${ownerToken}` },
    body: JSON.stringify({ status: 'Completed' }),
  });

  const rateRes = await fetch(`${baseUrl}/api/maintenance/${reqItem.request_id}/rating`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
    body: JSON.stringify({ rating: 5, feedback: 'Fast repair!' }),
  });
  assert.equal(rateRes.status, 200);
  const rated = await rateRes.json();
  assert.equal(rated.satisfaction_rating, 5);

  const analyticsRes = await fetch(`${baseUrl}/api/analytics`, {
    headers: { Authorization: `Bearer ${ownerToken}` },
  });
  assert.equal(analyticsRes.status, 200);
  const analytics = await analyticsRes.json();
  assert.ok(analytics.satisfaction.ratedCount >= 1);
  assert.ok(analytics.satisfaction.avgRating >= 4);

  const badPw = await fetch(`${baseUrl}/api/auth/password`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
    body: JSON.stringify({ current_password: 'wrong', new_password: 'newpassword123' }),
  });
  assert.equal(badPw.status, 401);

  const okPw = await fetch(`${baseUrl}/api/auth/password`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
    body: JSON.stringify({ current_password: 'password123', new_password: 'newpassword123' }),
  });
  assert.equal(okPw.status, 200);

  await fetch(`${baseUrl}/api/auth/password`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tenantToken}` },
    body: JSON.stringify({ current_password: 'newpassword123', new_password: 'password123' }),
  });
});

test('Explore portal users and SaaS users are completely isolated across DB, login, and JWT scope', async () => {
  const exploreEmail = `explore-iso-${Date.now()}@gmail.com`;
  const regRes = await fetch(`${baseUrl}/api/public/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Explore Only User',
      email: exploreEmail,
      password: 'password123',
      role: 'tenant',
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  createdUserIds.push(regData.user.id);
  assert.equal(regData.user.portal, 'explore');

  // Explore user cannot log in to SaaS
  const saasLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: exploreEmail, password: 'password123' }),
  });
  assert.equal(saasLoginRes.status, 403);

  // Explore JWT cannot call SaaS workspace APIs
  const saasApiRes = await fetch(`${baseUrl}/api/units`, {
    headers: { Authorization: `Bearer ${regData.token}` },
  });
  assert.equal(saasApiRes.status, 403);

  // SaaS-only tenant cannot log in to Explore
  const exploreLoginSaasUser = await fetch(`${baseUrl}/api/public/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'tenant@demo.com', password: 'password123' }),
  });
  assert.equal(exploreLoginSaasUser.status, 403);

  // Super Admin can log in to Explore for website management
  const adminExploreLogin = await fetch(`${baseUrl}/api/public/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@demo.com', password: 'password123' }),
  });
  assert.equal(adminExploreLogin.status, 200);
});
