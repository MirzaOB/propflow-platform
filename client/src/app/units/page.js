'use client';

import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

function formatUnitLabel(unitNumber) {
  return /^unit\b/i.test(String(unitNumber || '')) ? unitNumber : `Unit ${unitNumber}`;
}

export default function UnitsPage() {
  const { user, properties, units, refresh } = useApp();
  const isOwner = (user?.role || '').toLowerCase() === 'owner';

  const [unitNumber, setUnitNumber] = useState('');
  const [floor, setFloor] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const occupiedCount = units.filter((u) => u.is_active).length;
  const vacantCount = units.length - occupiedCount;

  async function handleCreateUnit(e) {
    e.preventDefault();
    if (!unitNumber.trim()) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.createUnit({
        property_id: properties?.[0]?.id || 1,
        unit_number: unitNumber.trim(),
        floor: Number(floor) || 1,
      });
      setSuccess(`Added ${formatUnitLabel(unitNumber.trim())}.`);
      setUnitNumber('');
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to add unit');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white/90 rounded-2xl border border-teal-100 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Total Units</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1">{units.length}</p>
        </div>
        <div className="bg-white/90 rounded-2xl border border-emerald-200/80 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Occupied</p>
          <p className="text-2xl font-semibold text-emerald-700 mt-1">{occupiedCount}</p>
        </div>
        <div className="bg-white/90 rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Vacant</p>
          <p className="text-2xl font-semibold text-slate-700 mt-1">{vacantCount}</p>
        </div>
      </div>

      {isOwner && (
        <form
          onSubmit={handleCreateUnit}
          className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3"
        >
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Add a New Unit</h2>
            <p className="text-xs text-slate-600">Create a unit so you can assign a tenant to it.</p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label htmlFor="unit-num" className="block text-xs font-medium text-slate-700 mb-1">
                Unit Name / Number
              </label>
              <input
                id="unit-num"
                type="text"
                value={unitNumber}
                onChange={(e) => setUnitNumber(e.target.value)}
                placeholder="e.g. Unit 201"
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
            <div className="w-full sm:w-28">
              <label htmlFor="unit-floor" className="block text-xs font-medium text-slate-700 mb-1">
                Floor
              </label>
              <input
                id="unit-floor"
                type="number"
                min="1"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer"
            >
              {busy ? 'Adding...' : 'Add Unit'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <div className="bg-white/90 rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Unit</th>
                <th className="px-5 py-3">Property</th>
                <th className="px-5 py-3">Floor</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Current Tenant</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {units.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No units found.
                  </td>
                </tr>
              ) : (
                units.map((u) => (
                  <tr key={u.id} className="hover:bg-teal-50/20">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{formatUnitLabel(u.unit_number)}</td>
                    <td className="px-5 py-3.5 text-slate-700">{u.property_name}</td>
                    <td className="px-5 py-3.5 text-slate-600">Floor {u.floor}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          u.is_active
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {u.is_active ? 'Occupied' : 'Vacant'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{u.tenant_name || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="md:hidden divide-y divide-slate-100">
          {units.map((u) => (
            <div key={u.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-900">{formatUnitLabel(u.unit_number)}</p>
                <p className="text-xs text-slate-600">
                  {u.property_name} · Floor {u.floor} {u.tenant_name ? `· ${u.tenant_name}` : ''}
                </p>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0 ${
                  u.is_active
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {u.is_active ? 'Occupied' : 'Vacant'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
