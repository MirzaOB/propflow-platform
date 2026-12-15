'use client';

import Link from 'next/link';
import { useState } from 'react';
import { API_URL, api } from '../lib/api';

const STATUS_BADGES = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  'In Progress': 'bg-sky-50 text-sky-800 border-sky-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function MaintenanceSection({
  requests,
  properties,
  units = [],
  staffList = [],
  userRole,
  onRefresh,
}) {
  const [propertyId, setPropertyId] = useState(
    properties?.[0]?.id ? String(properties[0].id) : '1'
  );
  const [unitId, setUnitId] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [imageData, setImageData] = useState('');
  const [imageName, setImageName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [assigningId, setAssigningId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [error, setError] = useState('');

  const role = (userRole || '').toLowerCase();
  const canCreate = role === 'tenant' || role === 'owner';
  const canUpdateStatus = role === 'staff' || role === 'owner';

  const filteredRequests =
    statusFilter === 'All'
      ? requests
      : requests.filter((r) => r.status === statusFilter);

  const propertyOptions =
    properties && properties.length > 0
      ? properties
      : [{ id: 1, name: 'Sunset Residences' }];

  const selectedPropertyId = propertyOptions.some(
    (p) => String(p.id) === String(propertyId)
  )
    ? propertyId
    : String(propertyOptions[0].id);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) {
      setImageData('');
      setImageName('');
      return;
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Only PNG, JPEG, or WEBP images are allowed.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be 4MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setError('');
      setImageData(String(reader.result || ''));
      setImageName(file.name);
    };
    reader.readAsDataURL(file);
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!issueDescription.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      await api.createMaintenance({
        property_id: Number(selectedPropertyId) || 1,
        unit_id: unitId ? Number(unitId) : undefined,
        issue_description: issueDescription.trim(),
        image_data: imageData || undefined,
      });
      setIssueDescription('');
      setUnitId('');
      setImageData('');
      setImageName('');
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message || 'Failed to submit maintenance request');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(id, nextStatus) {
    setError('');
    setUpdatingId(id);
    try {
      await api.updateMaintenanceStatus(id, nextStatus);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message || 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleAssignStaff(id, staffId) {
    if (!staffId) return;
    setError('');
    setAssigningId(id);
    try {
      await api.assignMaintenance(id, staffId);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message || 'Failed to assign staff');
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <section className="bg-white/90 backdrop-blur-sm rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.8}
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M11.42 15.17 17.25 21A2.652 2.652 0 0 0 21 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 1 1-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 0 0 4.486-6.336l-3.276 3.277a3.004 3.004 0 0 1-2.25-2.25l3.276-3.276a4.5 4.5 0 0 0-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437 1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008Z"
              />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Maintenance Requests
            </h2>
            <p className="text-xs text-slate-600">
              Submit issues and track live resolution progress
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full self-start sm:self-auto">
          {requests.length} total
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="mx-5 mt-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {canCreate && (
        <form
          onSubmit={handleCreate}
          className="p-5 border-b border-slate-100 bg-teal-50/30"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-3">
              <label
                htmlFor="maint-property"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Property
              </label>
              <select
                id="maint-property"
                value={selectedPropertyId}
                onChange={(e) => setPropertyId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                {propertyOptions.map((prop) => (
                  <option key={prop.id} value={prop.id}>
                    {prop.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="maint-unit"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Unit (Optional)
              </label>
              <select
                id="maint-unit"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="">Auto / General</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.unit_number}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-5">
              <label
                htmlFor="maint-issue"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Issue Description
              </label>
              <input
                id="maint-issue"
                type="text"
                required
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="e.g., Kitchen sink pipe is leaking under cabinet"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-teal-700 text-white px-4 py-2 text-sm font-medium hover:bg-teal-800 disabled:opacity-50 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
              >
                {submitting ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label
              htmlFor="maint-image"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Attach Image (PNG/JPG/WEBP, max 4MB)
            </label>
            <input
              id="maint-image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
            {imageName && (
              <span className="inline-flex items-center gap-2 text-xs text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-md">
                {imageName}
                <button
                  type="button"
                  onClick={() => {
                    setImageData('');
                    setImageName('');
                  }}
                  className="text-slate-500 hover:text-red-700 font-semibold cursor-pointer"
                  aria-label="Remove attached image"
                >
                  &times;
                </button>
              </span>
            )}
          </div>
        </form>
      )}

      {requests.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No maintenance requests yet.
        </div>
      ) : (
        <>
          <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-1.5 flex-wrap bg-white">
            {['All', 'Pending', 'In Progress', 'Completed'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  statusFilter === tab
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {filteredRequests.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No {statusFilter.toLowerCase()} maintenance requests.
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-600 bg-slate-50/70">
                      <th className="py-3 px-5">ID</th>
                      <th className="py-3 px-4">Property / Unit</th>
                      <th className="py-3 px-4">Issue Description</th>
                      <th className="py-3 px-4">Assigned Staff</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Created</th>
                      <th className="py-3 px-4">Resolved</th>
                      {canUpdateStatus && (
                        <th className="py-3 px-5 text-right">Actions</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredRequests.map((req) => {
                  const id = req.request_id ?? req.id;
                  const badge =
                    STATUS_BADGES[req.status] ||
                    'bg-slate-100 text-slate-700 border-slate-200';
                  return (
                    <tr key={id} className="hover:bg-teal-50/25 transition duration-150">
                      <td className="py-3.5 px-5 font-mono text-xs text-slate-600">
                        <Link href={`/maintenance/${id}`} className="text-teal-700 hover:underline font-semibold">
                          #{id}
                        </Link>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span>{req.property_name || `Property #${req.property_id || 1}`}</span>
                          {req.unit_number && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-teal-50 text-teal-800 border border-teal-200">
                              {req.unit_number}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 max-w-md">
                        <span>{req.issue_description}</span>
                        {req.attachment_url && (
                          <a
                            href={`${API_URL}${req.attachment_url}`}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-2 inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100"
                          >
                            Photo
                          </a>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {canUpdateStatus && staffList.length > 0 ? (
                          <select
                            aria-label={`Assign staff for request #${id}`}
                            value={req.assigned_staff_id ? String(req.assigned_staff_id) : ''}
                            disabled={assigningId === id}
                            onChange={(e) => handleAssignStaff(id, e.target.value)}
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer disabled:opacity-50"
                          >
                            <option value="">Unassigned</option>
                            {staffList.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-slate-600">
                            {req.assigned_staff_name || 'Unassigned'}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${badge}`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(req.created_date || req.created_at)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(req.resolution_date)}
                      </td>
                      {canUpdateStatus && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {req.status === 'Pending' && (
                              <button
                                type="button"
                                disabled={updatingId === id}
                                onClick={() =>
                                  handleStatusChange(id, 'In Progress')
                                }
                                className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100 disabled:opacity-50 transition duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                              >
                                Start Progress
                              </button>
                            )}
                            {req.status !== 'Completed' && (
                              <button
                                type="button"
                                disabled={updatingId === id}
                                onClick={() =>
                                  handleStatusChange(id, 'Completed')
                                }
                                className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 transition duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                              >
                                Complete
                              </button>
                            )}
                            {req.status === 'Completed' && (
                              <span className="text-xs text-slate-500">
                                Done
                              </span>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-slate-100">
            {filteredRequests.map((req) => {
              const id = req.request_id ?? req.id;
              const badge =
                STATUS_BADGES[req.status] ||
                'bg-slate-100 text-slate-700 border-slate-200';
              return (
                <div key={id} className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-600 flex items-center gap-1.5 flex-wrap">
                      <span>
                        #{id} ·{' '}
                        {req.property_name || `Property #${req.property_id || 1}`}
                      </span>
                      {req.unit_number && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-sans font-medium bg-teal-50 text-teal-800 border border-teal-200">
                          {req.unit_number}
                        </span>
                      )}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${badge}`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">
                    {req.issue_description}
                  </p>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Staff: {req.assigned_staff_name || 'Unassigned'}
                    </span>
                    {canUpdateStatus && staffList.length > 0 && (
                      <select
                        aria-label={`Assign staff for request #${id}`}
                        value={req.assigned_staff_id ? String(req.assigned_staff_id) : ''}
                        disabled={assigningId === id}
                        onChange={(e) => handleAssignStaff(id, e.target.value)}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
                      >
                        <option value="">Assign staff...</option>
                        {staffList.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Created: {formatDate(req.created_date || req.created_at)}
                    </span>
                    <span>Resolved: {formatDate(req.resolution_date)}</span>
                  </div>
                  {canUpdateStatus && req.status !== 'Completed' && (
                    <div className="flex items-center gap-2 pt-1">
                      {req.status === 'Pending' && (
                        <button
                          type="button"
                          disabled={updatingId === id}
                          onClick={() => handleStatusChange(id, 'In Progress')}
                          className="rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                        >
                          Start Progress
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={updatingId === id}
                        onClick={() => handleStatusChange(id, 'Completed')}
                        className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                      >
                        Complete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
