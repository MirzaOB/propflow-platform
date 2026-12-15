'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

export default function AmenitiesPage() {
  const { user, properties, amenities, refresh } = useApp();
  const isOwner = (user?.role || '').toLowerCase() === 'owner';

  const [amenityName, setAmenityName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleAddAmenity(e) {
    e.preventDefault();
    if (!amenityName.trim()) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.createAmenity({
        property_id: properties?.[0]?.id || 1,
        amenity_name: amenityName.trim(),
      });
      setSuccess(`Added ${amenityName.trim()}.`);
      setAmenityName('');
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to add amenity');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(a) {
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const next = a.availability_status === 'Available' ? 'Maintenance' : 'Available';
      await api.updateAmenityStatus(a.id, next);
      setSuccess(`${a.amenity_name} is now ${next}.`);
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to update status');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Shared Amenities</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Check live facility availability or reserve a time slot.
          </p>
        </div>
        <Link
          href="/bookings"
          className="rounded-lg bg-[#0369A1] px-4 py-2 text-xs font-medium text-white hover:bg-sky-800 transition self-start sm:self-auto"
        >
          Book an Amenity
        </Link>
      </div>

      {isOwner && (
        <form
          onSubmit={handleAddAmenity}
          className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm flex flex-col sm:flex-row sm:items-end gap-3"
        >
          <div className="flex-1">
            <label htmlFor="new-amenity" className="block text-xs font-medium text-slate-700 mb-1">
              Add New Amenity
            </label>
            <input
              id="new-amenity"
              type="text"
              value={amenityName}
              onChange={(e) => setAmenityName(e.target.value)}
              placeholder="e.g. Rooftop Lounge"
              required
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer"
          >
            {busy ? 'Adding...' : 'Add Amenity'}
          </button>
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

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {amenities.map((a) => {
          const isAvail = a.availability_status === 'Available';
          const bookingCount = (a.bookings || []).length;
          return (
            <div
              key={a.id}
              className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900">{a.amenity_name}</h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                      isAvail
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {a.availability_status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">{a.property_name}</p>
                <p className="text-xs text-slate-600 mt-3">
                  {bookingCount} upcoming reservation{bookingCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <Link
                  href="/bookings"
                  className="text-xs font-medium text-teal-700 hover:text-teal-900"
                >
                  Schedule slot &rarr;
                </Link>
                {isOwner && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggle(a)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {isAvail ? 'Pause for Maintenance' : 'Reopen'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
