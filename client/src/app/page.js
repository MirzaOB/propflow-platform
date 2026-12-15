'use client';

import Link from 'next/link';
import { useApp } from '../context/AppContext';
import DashboardCards from '../components/DashboardCards';
import AnalyticsSection from '../components/AnalyticsSection';
import OwnersPage from './owners/page';

function getPriorityLabel(createdDate, status) {
  if (status === 'Completed') return { label: 'Completed', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
  const hours = (Date.now() - new Date(createdDate).getTime()) / 3600000;
  if (hours > 36) return { label: 'Urgent (>36h)', cls: 'bg-red-50 text-red-700 border-red-200' };
  if (hours > 18) return { label: 'Needs Attention', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
  return { label: 'On Track', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
}

function formatMoney(cents) {
  return `$${((Number(cents) || 0) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function OverviewPage() {
  const {
    user,
    loadingData,
    dashboard,
    properties,
    units,
    tenants,
    requests,
    amenities,
    invoices,
    notifications,
    analytics,
  } = useApp();

  const role = (user?.role || 'tenant').toLowerCase();

  if (role === 'super_admin') {
    return <OwnersPage />;
  }

  if (loadingData && !dashboard) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-white/80 border border-teal-100" />
          ))}
        </div>
        <div className="h-48 rounded-2xl bg-white/80 border border-teal-100" />
      </div>
    );
  }

  const occupiedUnits = units.filter((u) => u.is_active).length;
  const openRequests = requests.filter((r) => r.status !== 'Completed');
  const allBookings = amenities.flatMap((a) =>
    (a.bookings || []).map((b) => ({ ...b, amenity_name: a.amenity_name }))
  );

  const myUnit = units.find((u) => u.tenant_id === user?.id);
  const myRequests = requests.filter((r) => r.tenant_id === user?.id);
  const myBookings = allBookings.filter((b) => b.user_id === user?.id);
  const pendingInvoices = invoices.filter((i) => i.status === 'Pending');

  const assignedToMe = requests.filter((r) => r.assigned_staff_id === user?.id);
  const staffTasks = assignedToMe.length > 0 ? assignedToMe : requests;

  const recentActivity = [
    ...requests.slice(0, 4).map((r) => ({
      id: `m-${r.request_id}`,
      title: `Maintenance #${r.request_id} (${r.status})`,
      detail: `${r.unit_number ? `${r.unit_number} · ` : ''}${r.issue_description}`,
      href: `/maintenance/${r.request_id}`,
      time: r.created_date,
    })),
    ...allBookings.slice(0, 3).map((b) => ({
      id: `b-${b.id}`,
      title: `${b.amenity_name} Booking (${b.status})`,
      detail: `${b.user_name} · ${b.booking_date} ${String(b.check_in_time).slice(0, 5)}–${String(b.check_out_time).slice(0, 5)}`,
      href: '/bookings',
      time: b.created_at,
    })),
  ]
    .sort((a, b) => new Date(b.time) - new Date(a.time))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Welcome back, {user?.name}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {(role === 'owner' || role === 'super_admin') && 'Here is a live snapshot of your properties, repairs, amenity bookings, and rent collection.'}
            {role === 'tenant' && 'Check your unit details, report an issue, book shared amenities, or pay your rent.'}
            {role === 'staff' && 'Review your maintenance tasks, update repair progress, and keep resolution times under 48 hours.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {(role === 'tenant' || role === 'owner' || role === 'super_admin') && (
            <Link
              href="/maintenance"
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 transition"
            >
              Report an Issue
            </Link>
          )}
          <Link
            href="/bookings"
            className="rounded-lg border border-teal-200 bg-teal-50/70 px-3.5 py-2 text-xs font-medium text-teal-800 hover:bg-teal-100 transition"
          >
            Book Amenity
          </Link>
          {role === 'tenant' && pendingInvoices.length > 0 && (
            <Link
              href="/payments"
              className="rounded-lg bg-[#0369A1] px-3.5 py-2 text-xs font-medium text-white hover:bg-sky-800 transition"
            >
              Pay Rent ({formatMoney(pendingInvoices[0].amount_cents)})
            </Link>
          )}
        </div>
      </div>

      <DashboardCards dashboard={dashboard} />

      {(role === 'owner' || role === 'super_admin') && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/properties" className="bg-white/90 rounded-2xl border border-teal-100 p-4 shadow-sm hover:border-teal-300 transition">
              <p className="text-xs text-slate-600">Total Properties</p>
              <p className="text-2xl font-semibold text-slate-900 mt-1">{properties.length}</p>
            </Link>
            <Link href="/units" className="bg-white/90 rounded-2xl border border-teal-100 p-4 shadow-sm hover:border-teal-300 transition">
              <p className="text-xs text-slate-600">Occupied Units</p>
              <p className="text-2xl font-semibold text-slate-900 mt-1">
                {occupiedUnits} <span className="text-xs font-normal text-slate-500">/ {units.length}</span>
              </p>
            </Link>
            <Link href="/tenants" className="bg-white/90 rounded-2xl border border-teal-100 p-4 shadow-sm hover:border-teal-300 transition">
              <p className="text-xs text-slate-600">Active Tenants</p>
              <p className="text-2xl font-semibold text-slate-900 mt-1">{tenants.length}</p>
            </Link>
            <Link href="/maintenance" className="bg-white/90 rounded-2xl border border-teal-100 p-4 shadow-sm hover:border-teal-300 transition">
              <p className="text-xs text-slate-600">Open Repairs</p>
              <p className="text-2xl font-semibold text-slate-900 mt-1">{openRequests.length}</p>
            </Link>
          </div>

          <AnalyticsSection analytics={analytics} />

          <section className="bg-white/90 rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Recent Activity</h3>
              <Link href="/maintenance" className="text-xs font-medium text-teal-700 hover:text-teal-900">
                View all maintenance &rarr;
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {recentActivity.length === 0 ? (
                <p className="px-5 py-6 text-xs text-slate-500">No recent activity recorded.</p>
              ) : (
                recentActivity.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-teal-50/30 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.title}</p>
                      <p className="text-xs text-slate-600 truncate">{item.detail}</p>
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {item.time ? new Date(item.time).toLocaleDateString() : ''}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </section>
        </>
      )}

      {role === 'tenant' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">My Home</h3>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-800 border border-teal-200">
                {myUnit
                  ? /^unit\b/i.test(myUnit.unit_number)
                    ? myUnit.unit_number
                    : `Unit ${myUnit.unit_number}`
                  : 'Unassigned'}
              </span>
            </div>
            <p className="text-xs text-slate-600">
              {myUnit
                ? `${myUnit.property_name} · Floor ${myUnit.floor} · Lease started ${myUnit.start_date ? new Date(myUnit.start_date).toLocaleDateString() : 'Active'}`
                : 'No active unit tenancy assigned yet.'}
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-600">
                Unpaid Rent Invoices: <strong className="text-slate-900">{pendingInvoices.length}</strong>
                {pendingInvoices[0] ? ` (${formatMoney(pendingInvoices[0].amount_cents)})` : ''}
              </span>
              <Link href="/payments" className="font-medium text-teal-700 hover:text-teal-900">
                View Payments &rarr;
              </Link>
            </div>
          </section>

          <section className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">My Amenity Bookings</h3>
              <Link href="/bookings" className="text-xs font-medium text-teal-700 hover:text-teal-900">
                Manage ({myBookings.length}) &rarr;
              </Link>
            </div>
            {myBookings.length === 0 ? (
              <p className="text-xs text-slate-500">
                No upcoming bookings. {amenities.filter((a) => a.availability_status === 'Available').length} amenities are open to reserve.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {myBookings.slice(0, 3).map((b) => (
                  <li key={b.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-200/70">
                    <span className="font-medium text-slate-900">{b.amenity_name}</span>
                    <span className="text-slate-600">{b.booking_date} · {String(b.check_in_time).slice(0, 5)}–{String(b.check_out_time).slice(0, 5)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">My Maintenance Requests</h3>
              <Link href="/maintenance" className="text-xs font-medium text-teal-700 hover:text-teal-900">
                View all ({myRequests.length}) &rarr;
              </Link>
            </div>
            {myRequests.length === 0 ? (
              <p className="text-xs text-slate-500">No maintenance requests submitted yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {myRequests.slice(0, 4).map((r) => (
                  <li key={r.request_id}>
                    <Link href={`/maintenance/${r.request_id}`} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-200/70 hover:border-teal-300 transition">
                      <span className="font-medium text-slate-900 truncate pr-2">#{r.request_id} {r.issue_description}</span>
                      <span className="text-slate-600 shrink-0">{r.status}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Recent Notifications</h3>
              <Link href="/notifications" className="text-xs font-medium text-teal-700 hover:text-teal-900">
                View all ({notifications.length}) &rarr;
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">You are all caught up.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {notifications.slice(0, 4).map((n) => (
                  <li key={n.id} className="rounded-xl bg-slate-50 px-3 py-2.5 border border-slate-200/70">
                    <p className="font-medium text-slate-900">{n.title}</p>
                    <p className="text-slate-600 truncate">{n.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {role === 'staff' && (
        <section className="bg-white/90 rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {assignedToMe.length > 0 ? 'My Assigned Tasks' : 'Active Maintenance Queue'}
              </h3>
              <p className="text-xs text-slate-600">
                Click any task to assign staff, inspect photos, or update repair status
              </p>
            </div>
            <Link href="/maintenance" className="text-xs font-medium text-teal-700 hover:text-teal-900">
              Open full queue &rarr;
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {staffTasks.length === 0 ? (
              <p className="px-5 py-6 text-xs text-slate-500">No tasks in queue.</p>
            ) : (
              staffTasks.slice(0, 8).map((r) => {
                const priority = getPriorityLabel(r.created_date, r.status);
                return (
                  <Link
                    key={r.request_id}
                    href={`/maintenance/${r.request_id}`}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-teal-50/30 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        #{r.request_id} · {r.issue_description}
                      </p>
                      <p className="text-xs text-slate-600">
                        {r.property_name} {r.unit_number ? `· ${r.unit_number}` : ''} · {r.status}
                      </p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0 ${priority.cls}`}>
                      {priority.label}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
  );
}
