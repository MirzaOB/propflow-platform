'use client';

import { useState } from 'react';
import { api } from '../lib/api';

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export default function OwnerPanel({
  properties,
  units,
  tenants,
  amenities,
  onRefresh,
}) {
  const [open, setOpen] = useState(false);
  const [unitNumber, setUnitNumber] = useState('');
  const [floor, setFloor] = useState('1');
  const [tenancyUnitId, setTenancyUnitId] = useState('');
  const [tenancyUserId, setTenancyUserId] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [amenityName, setAmenityName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const defaultPropertyId = properties?.[0]?.id || 1;
  const effectiveUnitId =
    tenancyUnitId || (units?.[0]?.id ? String(units[0].id) : '');
  const effectiveUserId =
    tenancyUserId || (tenants?.[0]?.id ? String(tenants[0].id) : '');

  async function runAction(fn, successMsg) {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await fn();
      setMessage(successMsg);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  }

  function handleAddUnit(e) {
    e.preventDefault();
    if (!unitNumber.trim()) return;
    runAction(async () => {
      await api.createUnit({
        property_id: defaultPropertyId,
        unit_number: unitNumber.trim(),
        floor: Number(floor) || 1,
      });
      setUnitNumber('');
    }, `Added unit ${unitNumber.trim()}.`);
  }

  function handleAssignTenancy(e) {
    e.preventDefault();
    if (!effectiveUnitId || !effectiveUserId) return;
    runAction(
      () =>
        api.createTenancy({
          unit_id: Number(effectiveUnitId),
          user_id: Number(effectiveUserId),
          start_date: startDate,
        }),
      'Tenancy assigned.'
    );
  }

  function handleAddAmenity(e) {
    e.preventDefault();
    if (!amenityName.trim()) return;
    runAction(async () => {
      await api.createAmenity({
        property_id: defaultPropertyId,
        amenity_name: amenityName.trim(),
      });
      setAmenityName('');
    }, `Added amenity ${amenityName.trim()}.`);
  }

  function handleToggleAmenity(amenity) {
    const nextStatus =
      amenity.availability_status === 'Available' ? 'Maintenance' : 'Available';
    runAction(
      () => api.updateAmenityStatus(amenity.id, nextStatus),
      `${amenity.amenity_name} set to ${nextStatus}.`
    );
  }

  return (
    <section className="bg-white/90 backdrop-blur-sm rounded-2xl border border-teal-200/80 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-teal-50/40 transition duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
      >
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
                d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75"
              />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Owner Management
            </h2>
            <p className="text-xs text-slate-600">
              {units.length} units · {tenants.length} tenants · {amenities.length}{' '}
              amenities
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-full">
          {open ? 'Hide' : 'Manage'}
        </span>
      </button>

      {open && (
        <div className="p-5 border-t border-slate-200 bg-teal-50/20 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}
          {message && (
            <div
              role="status"
              className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-sm text-emerald-800"
            >
              {message}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form
              onSubmit={handleAddUnit}
              className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
            >
              <h3 className="text-sm font-semibold text-slate-900">Add Unit</h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="owner-unit-number"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Unit Number
                  </label>
                  <input
                    id="owner-unit-number"
                    type="text"
                    required
                    value={unitNumber}
                    onChange={(e) => setUnitNumber(e.target.value)}
                    placeholder="Unit 201"
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label
                    htmlFor="owner-unit-floor"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Floor
                  </label>
                  <input
                    id="owner-unit-floor"
                    type="number"
                    required
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-teal-700 text-white py-1.5 text-xs font-medium hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                Create Unit
              </button>
            </form>

            <form
              onSubmit={handleAssignTenancy}
              className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
            >
              <h3 className="text-sm font-semibold text-slate-900">
                Assign Tenancy
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="owner-tenancy-unit"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Unit
                  </label>
                  <select
                    id="owner-tenancy-unit"
                    value={effectiveUnitId}
                    onChange={(e) => setTenancyUnitId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.unit_number}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="owner-tenancy-tenant"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Tenant
                  </label>
                  <select
                    id="owner-tenancy-tenant"
                    value={effectiveUserId}
                    onChange={(e) => setTenancyUserId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label
                    htmlFor="owner-tenancy-date"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Start Date
                  </label>
                  <input
                    id="owner-tenancy-date"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy || !effectiveUnitId || !effectiveUserId}
                  className="rounded-lg bg-teal-700 text-white px-3 py-1.5 text-xs font-medium hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  Assign
                </button>
              </div>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Amenities
              </h3>
              <form onSubmit={handleAddAmenity} className="flex gap-2">
                <input
                  aria-label="New amenity name"
                  type="text"
                  required
                  value={amenityName}
                  onChange={(e) => setAmenityName(e.target.value)}
                  placeholder="e.g., Rooftop Lounge"
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-lg bg-teal-700 text-white px-3 py-1.5 text-xs font-medium hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  Add
                </button>
              </form>
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {amenities.map((a) => {
                  const isMaint = a.availability_status !== 'Available';
                  return (
                    <div
                      key={a.id}
                      className="flex items-center justify-between text-xs py-1 px-2 rounded-md bg-slate-50 border border-slate-100"
                    >
                      <span className="font-medium text-slate-800 truncate">
                        {a.amenity_name}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleAmenity(a)}
                        className={`px-2 py-0.5 rounded border text-[11px] font-medium cursor-pointer transition ${
                          isMaint
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        {isMaint ? 'Set Available' : 'Set Maintenance'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
