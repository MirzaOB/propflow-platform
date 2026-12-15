'use client';

import { useApp } from '../../context/AppContext';

const ROLE_DESCRIPTIONS = {
  owner: 'Full access to properties, units, tenant assignments, maintenance, amenities, rent invoices, and analytics.',
  tenant: 'Submit maintenance requests, book shared amenities, check in/out, and pay rent invoices.',
  staff: 'View maintenance queue, claim or assign tasks, and update repair statuses from Pending to Completed.',
};

export default function SettingsPage() {
  const { user, sseConnected, logout } = useApp();
  const role = (user?.role || 'tenant').toLowerCase();
  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-2xl space-y-5">
      <section className="bg-white/90 rounded-2xl border border-teal-100 p-6 shadow-sm space-y-5">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-teal-700 text-white font-semibold flex items-center justify-center text-base shrink-0">
            {initials}
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{user?.name}</h2>
            <p className="text-xs text-slate-600">{user?.email}</p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Account Role</dt>
            <dd className="font-medium text-slate-900 capitalize mt-0.5">{role}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Real-Time Updates (SSE)</dt>
            <dd className="font-medium mt-0.5 flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${sseConnected ? 'bg-emerald-500' : 'bg-amber-500'}`}
                aria-hidden="true"
              />
              <span className="text-slate-900">
                {sseConnected ? 'Connected (Live)' : 'Reconnecting...'}
              </span>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-slate-500">What you can do</dt>
            <dd className="text-xs text-slate-700 mt-1">
              {ROLE_DESCRIPTIONS[role] || ROLE_DESCRIPTIONS.tenant}
            </dd>
          </div>
        </dl>
      </section>

      <section className="bg-white/90 rounded-2xl border border-teal-100 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Sign Out</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            End your current PropFlow session on this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition cursor-pointer self-start sm:self-auto"
        >
          Sign out
        </button>
      </section>
    </div>
  );
}
