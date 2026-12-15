'use client';

import { useState } from 'react';
import { api } from '../lib/api';

const BOOKING_BADGES = {
  Booked: 'bg-sky-50 text-sky-800 border-sky-200',
  'Checked In': 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Checked Out': 'bg-slate-100 text-slate-700 border-slate-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
};

const QUICK_SLOTS = [
  { label: '09:00–10:00', inTime: '09:00', outTime: '10:00' },
  { label: '10:00–11:00', inTime: '10:00', outTime: '11:00' },
  { label: '14:00–15:00', inTime: '14:00', outTime: '15:00' },
  { label: '18:00–19:00', inTime: '18:00', outTime: '19:00' },
];

function todayISO() {
  return new Date().toLocaleDateString('en-CA');
}

function formatTime(t) {
  if (!t) return '';
  return String(t).slice(0, 5);
}

function formatTimestamp(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function AmenitySection({ amenities = [], onRefresh }) {
  const [amenityId, setAmenityId] = useState('');
  const [bookingDate, setBookingDate] = useState(todayISO());
  const [checkInTime, setCheckInTime] = useState('10:00');
  const [checkOutTime, setCheckOutTime] = useState('11:00');
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const selectedAmenityId =
    amenities.some((a) => String(a.id) === String(amenityId))
      ? amenityId
      : amenities?.[0]?.id
      ? String(amenities[0].id)
      : '';

  const selectedAmenity = amenities.find(
    (a) => String(a.id) === String(selectedAmenityId)
  );
  const selectedUnavailable =
    selectedAmenity &&
    selectedAmenity.availability_status &&
    selectedAmenity.availability_status !== 'Available';

  const sameDayBookings = (selectedAmenity?.bookings || []).filter(
    (b) => String(b.booking_date).slice(0, 10) === bookingDate && b.status !== 'Cancelled'
  );

  async function handleBook(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (checkOutTime <= checkInTime) {
      setError('Check-out time must be after check-in time.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createBooking({
        amenity_id: Number(selectedAmenityId),
        property_id: selectedAmenity?.property_id || 1,
        booking_date: bookingDate,
        check_in_time: checkInTime,
        check_out_time: checkOutTime,
      });
      setSuccess(
        `Reserved ${selectedAmenity?.amenity_name || 'Amenity'} on ${bookingDate} (${checkInTime}–${checkOutTime}).`
      );
      if (onRefresh) await onRefresh();
    } catch (err) {
      if (err.status === 409) {
        setError(
          err.message ||
            'Double booking prevented: this amenity already has an overlapping booking for that time slot.'
        );
      } else {
        setError(err.message || 'Failed to create booking');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function runBookingAction(id, fn, fallbackMsg) {
    setError('');
    setSuccess('');
    setActionId(id);
    try {
      await fn(id);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message || fallbackMsg);
    } finally {
      setActionId(null);
    }
  }

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 bg-white/90 backdrop-blur-sm rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Reserve an Amenity</h2>
            <p className="text-xs text-slate-600">Conflict-free time slot reservation</p>
          </div>
        </div>

        <form onSubmit={handleBook} className="p-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700 flex items-start gap-2">
              <svg className="w-4 h-4 text-red-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
              </svg>
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              {success}
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-2">Select Amenity</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
              {amenities.map((a) => {
                const selected = String(a.id) === String(selectedAmenityId);
                const avail = a.availability_status === 'Available';
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAmenityId(String(a.id))}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                      selected
                        ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <span className="block text-sm font-medium text-slate-900">{a.amenity_name}</span>
                      <span className="block text-[11px] text-slate-500">
                        {(a.bookings || []).length} scheduled
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        avail
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {a.availability_status}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="booking-date" className="block text-xs font-medium text-slate-700 mb-1">
              Booking Date
            </label>
            <input
              id="booking-date"
              type="date"
              required
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">Quick Time Slots</span>
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_SLOTS.map((slot) => {
                const active = checkInTime === slot.inTime && checkOutTime === slot.outTime;
                const taken = sameDayBookings.some(
                  (b) => formatTime(b.check_in_time) < slot.outTime && formatTime(b.check_out_time) > slot.inTime
                );
                return (
                  <button
                    key={slot.label}
                    type="button"
                    onClick={() => {
                      setCheckInTime(slot.inTime);
                      setCheckOutTime(slot.outTime);
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer flex items-center justify-between ${
                      active
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : taken
                        ? 'border-amber-200 bg-amber-50/70 text-amber-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{slot.label}</span>
                    {taken && !active && <span className="text-[10px]">Busy</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="booking-checkin" className="block text-xs font-medium text-slate-700 mb-1">
                Check-in
              </label>
              <input
                id="booking-checkin"
                type="time"
                required
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
            <div>
              <label htmlFor="booking-checkout" className="block text-xs font-medium text-slate-700 mb-1">
                Check-out
              </label>
              <input
                id="booking-checkout"
                type="time"
                required
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          {selectedUnavailable && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {selectedAmenity.amenity_name} is currently under Maintenance and cannot be booked.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || amenities.length === 0 || selectedUnavailable}
            className="w-full rounded-xl bg-[#0369A1] text-white px-4 py-2.5 text-sm font-medium hover:bg-sky-800 disabled:opacity-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700 focus-visible:ring-offset-2"
          >
            {submitting
              ? 'Checking availability...'
              : selectedUnavailable
              ? 'Under Maintenance'
              : `Book ${selectedAmenity?.amenity_name || 'Slot'}`}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-4">
        {amenities.map((amenity) => {
          const bookings = amenity.bookings || [];
          const isMaintenance =
            amenity.availability_status && amenity.availability_status !== 'Available';
          const isOccupied = bookings.some((b) => b.status === 'Checked In');
          const statusLabel = isMaintenance
            ? amenity.availability_status
            : isOccupied
            ? 'In Use'
            : 'Available';

          return (
            <div
              key={amenity.id}
              className="bg-white/90 backdrop-blur-sm rounded-2xl border border-teal-100 shadow-sm overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{amenity.amenity_name}</h3>
                  <p className="text-xs text-slate-600">
                    {bookings.length} upcoming reservation{bookings.length === 1 ? '' : 's'}
                  </p>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                    isMaintenance
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : isOccupied
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {statusLabel}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {bookings.length === 0 ? (
                  <p className="text-xs text-slate-500 py-5 text-center">
                    No upcoming bookings — all slots open.
                  </p>
                ) : (
                  bookings.map((b) => {
                    const bBadge =
                      BOOKING_BADGES[b.status] || 'bg-slate-100 text-slate-700 border-slate-200';
                    const dateStr = b.booking_date ? String(b.booking_date).slice(0, 10) : '';
                    return (
                      <div
                        key={b.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-teal-50/20 transition"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-slate-900">
                              {dateStr} · {formatTime(b.check_in_time)}–{formatTime(b.check_out_time)}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${bBadge}`}>
                              {b.status}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            {b.user_name ? `Reserved by ${b.user_name}` : ''}
                            {(b.checked_in_at || b.checked_out_at) && ' · '}
                            {b.checked_in_at && `In: ${formatTimestamp(b.checked_in_at)}`}
                            {b.checked_in_at && b.checked_out_at && ' · '}
                            {b.checked_out_at && `Out: ${formatTimestamp(b.checked_out_at)}`}
                          </p>
                        </div>

                        {(b.status === 'Booked' || b.status === 'Checked In') && (
                          <div className="flex items-center gap-2 shrink-0">
                            {b.status === 'Booked' && (
                              <>
                                <button
                                  type="button"
                                  disabled={actionId === b.id}
                                  onClick={() =>
                                    runBookingAction(b.id, api.checkInBooking, 'Check-in failed')
                                  }
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 transition cursor-pointer"
                                >
                                  Check In
                                </button>
                                <button
                                  type="button"
                                  disabled={actionId === b.id}
                                  onClick={() =>
                                    runBookingAction(b.id, api.cancelBooking, 'Cancel booking failed')
                                  }
                                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 transition cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            {b.status === 'Checked In' && (
                              <button
                                type="button"
                                disabled={actionId === b.id}
                                onClick={() =>
                                  runBookingAction(b.id, api.checkOutBooking, 'Check-out failed')
                                }
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition cursor-pointer"
                              >
                                Check Out
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
