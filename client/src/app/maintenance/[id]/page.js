'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useApp } from '../../../context/AppContext';
import { API_URL, api } from '../../../lib/api';

const STATUS_BADGES = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  'In Progress': 'bg-sky-50 text-sky-800 border-sky-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export default function MaintenanceDetailPage() {
  const { id } = useParams();
  const { user, requests, staffList, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');

  const item = requests.find((r) => String(r.request_id) === String(id));
  const role = (user?.role || '').toLowerCase();
  const canManage = role === 'owner' || role === 'staff';

  if (!item) {
    return (
      <div className="bg-white/90 rounded-2xl border border-teal-100 p-8 text-center space-y-3">
        <p className="text-sm text-slate-600">Maintenance request #{id} not found.</p>
        <Link href="/maintenance" className="inline-block text-xs font-medium text-teal-700 hover:text-teal-900">
          &larr; Back to Maintenance Requests
        </Link>
      </div>
    );
  }

  async function handleStatus(nextStatus) {
    setError('');
    setBusy(true);
    try {
      await api.updateMaintenanceStatus(item.request_id, nextStatus);
      await refresh();
    } catch (err) {
      setError(err.message || 'Status update failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleAssign(staffId) {
    if (!staffId) return;
    setError('');
    setBusy(true);
    try {
      await api.assignMaintenance(item.request_id, staffId);
      await refresh();
    } catch (err) {
      setError(err.message || 'Assignment failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleRate(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.rateMaintenance(item.request_id, rating, feedback);
      await refresh();
    } catch (err) {
      setError(err.message || 'Could not submit rating');
    } finally {
      setBusy(false);
    }
  }

  const badge = STATUS_BADGES[item.status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const steps = [
    { label: 'Submitted (Pending)', done: true, date: item.created_date },
    { label: 'In Progress', done: item.status === 'In Progress' || item.status === 'Completed' },
    { label: 'Completed', done: item.status === 'Completed', date: item.resolution_date },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/maintenance" className="text-xs font-medium text-teal-700 hover:text-teal-900">
          &larr; Back to Maintenance Requests
        </Link>
        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${badge}`}>
          {item.status}
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white/90 rounded-2xl border border-teal-100 p-6 shadow-sm space-y-5">
          <div>
            <p className="text-xs font-medium text-slate-500">Request #{item.request_id}</p>
            <h2 className="text-lg font-semibold text-slate-900 mt-1">{item.issue_description}</h2>
            {item.attachment_url && (
              <div className="mt-4">
                <p className="text-xs font-medium text-slate-600 mb-2">Attached Photo</p>
                <img
                  src={`${API_URL}${item.attachment_url}`}
                  alt={`Attachment for request #${item.request_id}`}
                  className="max-h-64 rounded-xl border border-slate-200 object-contain bg-slate-50"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-100 text-xs">
            <div>
              <span className="text-slate-500 block">Property</span>
              <span className="font-medium text-slate-900">{item.property_name}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Unit</span>
              <span className="font-medium text-slate-900">{item.unit_number ? `Unit ${item.unit_number}` : 'General'}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Reported By</span>
              <span className="font-medium text-slate-900">{item.tenant_name}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Assigned Staff</span>
              <span className="font-medium text-slate-900">{item.assigned_staff_name || 'Unassigned'}</span>
            </div>
          </div>

          {canManage && (
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
              <label htmlFor="detail-staff" className="text-xs font-medium text-slate-700">
                Assign Staff:
              </label>
              <select
                id="detail-staff"
                value={item.assigned_staff_id || ''}
                disabled={busy}
                onChange={(e) => handleAssign(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              >
                <option value="">Select staff...</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>

              <div className="ml-auto flex items-center gap-2">
                {item.status !== 'In Progress' && item.status !== 'Completed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStatus('In Progress')}
                    className="rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
                  >
                    Mark In Progress
                  </button>
                )}
                {item.status !== 'Completed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleStatus('Completed')}
                    className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
                  >
                    Mark Completed
                  </button>
                )}
              </div>
            </div>
          )}

          {item.status === 'Completed' && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Tenant Satisfaction Rating
              </h3>
              {item.satisfaction_rating ? (
                <div className="rounded-xl bg-teal-50/70 border border-teal-100 p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-teal-900">
                    Rated {item.satisfaction_rating} / 5
                  </p>
                  {item.satisfaction_feedback && (
                    <p className="text-slate-700">{item.satisfaction_feedback}</p>
                  )}
                </div>
              ) : role === 'tenant' && Number(item.tenant_id) === Number(user?.id) ? (
                <form onSubmit={handleRate} className="space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                          rating >= n
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        <span>{n}</span>
                        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="w-3.5 h-3.5">
                          <path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z" />
                        </svg>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Optional feedback on repair quality..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="cursor-pointer rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      Submit
                    </button>
                  </div>
                </form>
              ) : (
                <p className="text-xs text-slate-500">Awaiting tenant feedback.</p>
              )}
            </div>
          )}
        </div>

        <div className="bg-white/90 rounded-2xl border border-teal-100 p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Status Timeline</h3>
          <ol className="space-y-4">
            {steps.map((step) => (
              <li key={step.label} className="flex items-start gap-3">
                <span
                  className={`mt-0.5 h-3 w-3 rounded-full shrink-0 ${
                    step.done ? 'bg-teal-700' : 'bg-slate-200'
                  }`}
                  aria-hidden="true"
                />
                <div className="text-xs">
                  <p className={`font-medium ${step.done ? 'text-slate-900' : 'text-slate-400'}`}>
                    {step.label}
                  </p>
                  {step.date && (
                    <p className="text-slate-500 mt-0.5">
                      {new Date(step.date).toLocaleString()}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
