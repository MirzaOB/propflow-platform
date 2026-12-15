'use client';

import { useState } from 'react';
import { api } from '../lib/api';

function formatCurrency(cents) {
  return `$${((Number(cents) || 0) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function StaffPayoutsSection({
  payouts = [],
  staffList = [],
  userRole,
  onRefresh,
}) {
  const role = (userRole || '').toLowerCase();
  const isOwner = role === 'owner' || role === 'super_admin';

  const [staffId, setStaffId] = useState('');
  const [amountDollars, setAmountDollars] = useState('500');
  const [note, setNote] = useState('Monthly maintenance payout');
  const [methodById, setMethodById] = useState({});
  const [creating, setCreating] = useState(false);
  const [payingId, setPayingId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const effectiveStaffId = staffId || (staffList?.[0]?.id ? String(staffList[0].id) : '');

  async function handleCreatePayout(e) {
    e.preventDefault();
    const cents = Math.round(Number(amountDollars) * 100);
    if (!effectiveStaffId || !cents || cents <= 0) {
      setError('Select a staff member and enter a positive amount.');
      return;
    }
    setError('');
    setSuccess('');
    setCreating(true);
    try {
      await api.createStaffPayout({
        staff_id: Number(effectiveStaffId),
        amount_cents: cents,
        note: note.trim() || 'Maintenance payout',
      });
      setSuccess('Staff payout issued.');
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message || 'Failed to issue payout');
    } finally {
      setCreating(false);
    }
  }

  async function handlePayStaff(payoutId) {
    setError('');
    setSuccess('');
    setPayingId(payoutId);
    const chosenMethod = methodById[payoutId] || 'UPI';
    try {
      const paid = await api.payStaffPayout(payoutId, {
        payment_method: chosenMethod,
        simulate_outcome: 'SUCCESS',
      });
      setSuccess(`Paid ${paid.staff_name} via ${paid.payment_method} (${paid.payment_ref}).`);
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message || 'Staff payout failed');
    } finally {
      setPayingId(null);
    }
  }

  async function handleExportReport() {
    setError('');
    setExporting(true);
    try {
      await api.exportStaffPayoutsCsv();
    } catch (err) {
      setError(err.message || 'Failed to export payment report');
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="bg-white/90 backdrop-blur-sm rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {isOwner ? 'Staff Payouts & Payment Report' : 'My Staff Payouts'}
          </h2>
          <p className="text-xs text-slate-600">
            {isOwner
              ? 'Pay staff via Online (UPI/Card/Netbanking), Cash, or Check and export payment logs'
              : 'Track when and how you were paid (Online, Cash, or Check)'}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
            {payouts.length} payout{payouts.length === 1 ? '' : 's'}
          </span>
          {isOwner && (
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportReport}
              className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 disabled:opacity-50 transition cursor-pointer"
            >
              {exporting ? 'Exporting...' : 'Export Payment Report (CSV)'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="mx-5 mt-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="mx-5 mt-4 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-sm text-emerald-800">
          {success}
        </div>
      )}

      {isOwner && (
        <form onSubmit={handleCreatePayout} className="p-5 border-b border-slate-100 bg-teal-50/30">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label htmlFor="payout-staff" className="block text-xs font-medium text-slate-700 mb-1">
                Staff Member
              </label>
              <select
                id="payout-staff"
                value={effectiveStaffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.upi_id ? `· ${s.upi_id}` : `(${s.email})`}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="payout-amount" className="block text-xs font-medium text-slate-700 mb-1">
                Amount (USD)
              </label>
              <input
                id="payout-amount"
                type="number"
                min="1"
                required
                value={amountDollars}
                onChange={(e) => setAmountDollars(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="payout-note" className="block text-xs font-medium text-slate-700 mb-1">
                Note
              </label>
              <input
                id="payout-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Monthly maintenance payout"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={creating || !effectiveStaffId}
                className="w-full rounded-lg bg-teal-700 text-white px-4 py-2 text-sm font-medium hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer"
              >
                {creating ? 'Issuing...' : 'Issue Payout'}
              </button>
            </div>
          </div>
        </form>
      )}

      {payouts.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No staff payouts recorded yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {payouts.map((p) => {
            const paidAtStr = p.paid_at ? new Date(p.paid_at).toLocaleString() : '';
            return (
              <div
                key={p.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-teal-50/20 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-slate-500">#{p.id}</span>
                    <span className="text-base font-semibold text-slate-900">
                      {formatCurrency(p.amount_cents)}
                    </span>
                    <span className="text-xs font-medium text-slate-700">{p.staff_name}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                        p.status === 'Paid'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {p.note}
                    {p.payment_method ? ` · Paid via ${p.payment_method}` : ''}
                    {paidAtStr ? ` on ${paidAtStr}` : ''}
                    {p.payment_ref && (
                      <span className="ml-1.5 font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                        {p.payment_ref}
                      </span>
                    )}
                  </p>
                </div>

                {isOwner && p.status !== 'Paid' && (
                  <div className="flex items-center gap-2 self-start sm:self-auto">
                    <select
                      aria-label={`Payment method for payout #${p.id}`}
                      value={methodById[p.id] || 'UPI'}
                      onChange={(e) =>
                        setMethodById((prev) => ({ ...prev, [p.id]: e.target.value }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                    >
                      <option value="UPI">Online (UPI)</option>
                      <option value="CARD">Online (Card)</option>
                      <option value="NETBANKING">Online (Netbanking)</option>
                      <option value="CASH">Cash</option>
                      <option value="CHECK">Check</option>
                    </select>
                    <button
                      type="button"
                      disabled={payingId === p.id}
                      onClick={() => handlePayStaff(p.id)}
                      className="rounded-lg bg-[#0369A1] text-white px-4 py-1.5 text-xs font-medium hover:bg-sky-800 disabled:opacity-50 transition cursor-pointer"
                    >
                      {payingId === p.id ? 'Paying...' : 'Pay Staff'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
