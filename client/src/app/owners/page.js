'use client';

import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

export default function OwnersPage() {
  const { user, refresh } = useApp();
  const isSuperAdmin = (user?.role || '').toLowerCase() === 'super_admin';

  const [owners, setOwners] = useState([]);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('password123');
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadOwners = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      const list = await api.getOwners();
      setOwners(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || 'Failed to load owners');
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadOwners();
  }, [loadOwners]);

  if (!isSuperAdmin) {
    return (
      <div className="bg-white/90 rounded-2xl border border-teal-100 p-8 text-center text-sm text-slate-600">
        Owner Management is restricted to Super Admins.
      </div>
    );
  }

  const totalProps = owners.reduce((s, o) => s + (Number(o.property_count) || 0), 0);
  const totalUnits = owners.reduce((s, o) => s + (Number(o.unit_count) || 0), 0);

  async function handleCreateOwner(e) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.createOwner({
        name: name.trim(),
        email: email.trim(),
        password: password || 'password123',
      });
      setSuccess(`Added owner ${name.trim()}.`);
      setName('');
      setEmail('');
      await loadOwners();
      if (refresh) await refresh();
    } catch (err) {
      setError(err.message || 'Failed to add owner');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveOwner(owner) {
    setError('');
    setSuccess('');
    setRemovingId(owner.id);
    try {
      await api.deleteOwner(owner.id);
      setSuccess(`Removed owner ${owner.name}.`);
      await loadOwners();
      if (refresh) await refresh();
    } catch (err) {
      setError(err.message || 'Failed to remove owner');
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white/90 rounded-2xl border border-indigo-200/80 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Total Owners</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1">{owners.length}</p>
        </div>
        <div className="bg-white/90 rounded-2xl border border-teal-100 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Managed Properties</p>
          <p className="text-2xl font-semibold text-teal-700 mt-1">{totalProps}</p>
        </div>
        <div className="bg-white/90 rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Total Units</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1">{totalUnits}</p>
        </div>
      </div>

      <form
        onSubmit={handleCreateOwner}
        className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3"
      >
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Onboard a New Property Owner</h2>
          <p className="text-xs text-slate-600">
            Each owner has isolated access to their own properties, units, maintenance, and revenue.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="o-name" className="block text-xs font-medium text-slate-700 mb-1">
              Owner Name
            </label>
            <input
              id="o-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Morgan Ellis"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="o-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              id="o-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="morgan@properties.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="o-pass" className="block text-xs font-medium text-slate-700 mb-1">
              Temporary Password
            </label>
            <input
              id="o-pass"
              type="text"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer"
          >
            {busy ? 'Adding...' : 'Add Owner'}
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {owners.map((o) => (
          <div
            key={o.id}
            className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 truncate">{o.name}</h3>
                <p className="text-xs text-slate-500 truncate">{o.email}</p>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-teal-50 text-teal-800 border border-teal-200 shrink-0">
                Owner
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                <p className="text-base font-semibold text-slate-900">{o.property_count}</p>
                <p className="text-[11px] text-slate-600">Properties</p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                <p className="text-base font-semibold text-slate-900">{o.unit_count}</p>
                <p className="text-[11px] text-slate-600">Units</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                Joined {o.created_at ? new Date(o.created_at).toLocaleDateString() : ''}
              </span>
              <button
                type="button"
                disabled={removingId === o.id}
                onClick={() => handleRemoveOwner(o)}
                className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 transition cursor-pointer"
              >
                {removingId === o.id ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
