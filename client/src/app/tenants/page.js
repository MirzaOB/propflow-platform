'use client';

import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

function formatUnitLabel(unitNumber) {
  return /^unit\b/i.test(String(unitNumber || '')) ? unitNumber : `Unit ${unitNumber}`;
}

export default function TenantsPage() {
  const { user, tenants, units, refresh } = useApp();
  const isOwner = ['owner', 'super_admin'].includes((user?.role || '').toLowerCase());

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('password123');
  const [unitId, setUnitId] = useState('');
  const [userId, setUserId] = useState('');
  const [startDate, setStartDate] = useState(() =>
    new Date().toLocaleDateString('en-CA')
  );
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!isOwner) {
    return (
      <div className="bg-white/90 rounded-2xl border border-teal-100 p-8 text-center text-sm text-slate-600">
        Tenants directory is restricted to Property Owners.
      </div>
    );
  }

  const effectiveUnitId = unitId || (units?.[0]?.id ? String(units[0].id) : '');
  const effectiveUserId = userId || (tenants?.[0]?.id ? String(tenants[0].id) : '');

  async function handleRegisterTenant(e) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.createTenant({
        name: name.trim(),
        email: email.trim(),
        password: password || 'password123',
      });
      setSuccess(`Registered tenant ${name.trim()}.`);
      setName('');
      setEmail('');
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to register tenant');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveTenant(tenant) {
    setError('');
    setSuccess('');
    setRemovingId(tenant.id);
    try {
      await api.deleteTenant(tenant.id);
      setSuccess(`Removed tenant ${tenant.name}.`);
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to remove tenant');
    } finally {
      setRemovingId(null);
    }
  }

  async function handleAssign(e) {
    e.preventDefault();
    if (!effectiveUnitId || !effectiveUserId) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.createTenancy({
        unit_id: Number(effectiveUnitId),
        user_id: Number(effectiveUserId),
        start_date: startDate,
      });
      setSuccess('Tenancy updated successfully.');
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to assign tenancy');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleRegisterTenant}
        className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3"
      >
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Register New Tenant</h2>
          <p className="text-xs text-slate-600">
            Tenants registered here belong exclusively to your account and are hidden from other owners.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="reg-t-name" className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="reg-t-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jordan Taylor"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-t-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              id="reg-t-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jordan@tenant.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-t-pass" className="block text-xs font-medium text-slate-700 mb-1">
              Temporary Password
            </label>
            <input
              id="reg-t-pass"
              type="text"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer"
          >
            {busy ? 'Registering...' : 'Register Tenant'}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleAssign}
        className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3"
      >
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Assign Tenant to Unit</h2>
          <p className="text-xs text-slate-600">
            Select a unit and tenant to start an active lease (replaces any prior active lease on that unit).
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="t-unit" className="block text-xs font-medium text-slate-700 mb-1">
              Unit
            </label>
            <select
              id="t-unit"
              value={effectiveUnitId}
              onChange={(e) => setUnitId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {formatUnitLabel(u.unit_number)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="t-user" className="block text-xs font-medium text-slate-700 mb-1">
              Tenant
            </label>
            <select
              id="t-user"
              value={effectiveUserId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="t-date" className="block text-xs font-medium text-slate-700 mb-1">
              Lease Start Date
            </label>
            <input
              id="t-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !effectiveUnitId || !effectiveUserId}
            className="rounded-lg bg-[#0369A1] px-4 py-2 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50 transition cursor-pointer"
          >
            {busy ? 'Assigning...' : 'Assign Tenancy'}
          </button>
        </div>
      </form>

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
                <th className="px-5 py-3">Tenant</th>
                <th className="px-5 py-3">Email</th>
                <th className="px-5 py-3">Assigned Unit</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenants.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                    No tenant accounts registered for your properties yet.
                  </td>
                </tr>
              ) : (
                tenants.map((t) => {
                  const activeUnit = units.find((u) => u.tenant_id === t.id && u.is_active);
                  return (
                    <tr key={t.id} className="hover:bg-teal-50/20">
                      <td className="px-5 py-3.5 font-medium text-slate-900">{t.name}</td>
                      <td className="px-5 py-3.5 text-slate-600">{t.email}</td>
                      <td className="px-5 py-3.5">
                        {activeUnit ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-teal-50 text-teal-800 border border-teal-200">
                            {formatUnitLabel(activeUnit.unit_number)} · {activeUnit.property_name}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={removingId === t.id}
                          onClick={() => handleRemoveTenant(t)}
                          className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                        >
                          {removingId === t.id ? 'Removing...' : 'Remove'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="md:hidden divide-y divide-slate-100">
          {tenants.map((t) => {
            const activeUnit = units.find((u) => u.tenant_id === t.id && u.is_active);
            return (
              <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{t.name}</p>
                  <p className="text-xs text-slate-600">{t.email}</p>
                  <p className="text-xs font-medium text-teal-800 mt-1">
                    {activeUnit ? formatUnitLabel(activeUnit.unit_number) : 'Unassigned'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={removingId === t.id}
                  onClick={() => handleRemoveTenant(t)}
                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
