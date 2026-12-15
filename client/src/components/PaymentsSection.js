'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

const INVOICE_BADGES = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Overdue: 'bg-red-50 text-red-700 border-red-200',
};

const PAYMENT_METHODS = [
  { id: 'UPI', label: 'UPI', sub: 'Instant test' },
  { id: 'CARD', label: 'Card', sub: 'Tokenized test' },
  { id: 'NETBANKING', label: 'Netbanking', sub: 'Sandbox bank' },
];

function formatCurrency(cents) {
  return `$${((Number(cents) || 0) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function todayISO() {
  return new Date().toLocaleDateString('en-CA');
}

export default function PaymentsSection({
  invoices = [],
  units = [],
  userRole,
  onRefresh,
}) {
  const [unitId, setUnitId] = useState('');
  const [amountDollars, setAmountDollars] = useState('1500');
  const [dueDate, setDueDate] = useState(todayISO());
  const [statusFilter, setStatusFilter] = useState('All');
  const [creating, setCreating] = useState(false);
  const [payingId, setPayingId] = useState(null);
  const [gatewayInvoice, setGatewayInvoice] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [simulateOutcome, setSimulateOutcome] = useState('SUCCESS');
  const [gatewayError, setGatewayError] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const role = (userRole || '').toLowerCase();
  const isOwner = role === 'owner';
  const effectiveUnitId = unitId || (units?.[0]?.id ? String(units[0].id) : '');

  const paidInvoices = invoices.filter((i) => i.status === 'Paid');
  const dueInvoices = invoices.filter((i) => i.status !== 'Paid');
  const totalPaidCents = paidInvoices.reduce((s, i) => s + (Number(i.amount_cents) || 0), 0);
  const totalDueCents = dueInvoices.reduce((s, i) => s + (Number(i.amount_cents) || 0), 0);

  const visibleInvoices =
    statusFilter === 'All'
      ? invoices
      : statusFilter === 'Paid'
      ? paidInvoices
      : dueInvoices;

  useEffect(() => {
    if (!gatewayInvoice) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setGatewayInvoice(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gatewayInvoice]);

  async function handleCreateInvoice(e) {
    e.preventDefault();
    const cents = Math.round(Number(amountDollars) * 100);
    if (!effectiveUnitId || !cents || cents <= 0) {
      setError('Valid unit and positive amount are required.');
      return;
    }
    setError('');
    setSuccess('');
    setCreating(true);
    try {
      await api.createInvoice({
        unit_id: Number(effectiveUnitId),
        amount_cents: cents,
        due_date: dueDate,
      });
      setSuccess('Rent invoice issued.');
      if (onRefresh) await onRefresh();
    } catch (err) {
      setError(err.message || 'Failed to create invoice');
    } finally {
      setCreating(false);
    }
  }

  async function handleConfirmGatewayPay(e) {
    e.preventDefault();
    if (!gatewayInvoice) return;
    const invoiceId = gatewayInvoice.id;
    setGatewayError('');
    setSuccess('');
    setPayingId(invoiceId);
    const idempotencyKey =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `pay-${invoiceId}-${Date.now()}`;
    try {
      const paid = await api.payInvoice(invoiceId, idempotencyKey, {
        payment_method: paymentMethod,
        simulate_outcome: simulateOutcome,
      });
      setGatewayInvoice(null);
      setSuccess(
        `Payment confirmed via ${paid.payment_method || paymentMethod} (${paid.payment_ref || 'Paid'}).`
      );
      if (onRefresh) await onRefresh();
    } catch (err) {
      setGatewayError(err.message || 'Payment declined by gateway.');
    } finally {
      setPayingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white/90 rounded-2xl border border-amber-200/80 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-600">Balance Due</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1">
              {formatCurrency(totalDueCents)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {dueInvoices.length} unpaid invoice{dueInvoices.length === 1 ? '' : 's'}
            </p>
          </div>
          <span className="h-10 w-10 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          </span>
        </div>

        <div className="bg-white/90 rounded-2xl border border-emerald-200/80 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-600">Total Settled</p>
            <p className="text-2xl font-semibold text-slate-900 mt-1">
              {formatCurrency(totalPaidCents)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {paidInvoices.length} paid receipt{paidInvoices.length === 1 ? '' : 's'}
            </p>
          </div>
          <span className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          </span>
        </div>
      </div>

      <section className="bg-white/90 backdrop-blur-sm rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Rent Invoices &amp; Ledger
            </h2>
            <p className="text-xs text-slate-600">
              Idempotent checkout with sandbox payment gateway
            </p>
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Filter invoices">
            {['All', 'Pending', 'Paid'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  statusFilter === tab
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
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
          <form onSubmit={handleCreateInvoice} className="p-5 border-b border-slate-100 bg-teal-50/30">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label htmlFor="invoice-unit" className="block text-xs font-medium text-slate-700 mb-1">
                  Unit (Active Tenancy)
                </label>
                <select
                  id="invoice-unit"
                  value={effectiveUnitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.unit_number}
                      {u.tenant_name ? ` (${u.tenant_name})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="invoice-amount" className="block text-xs font-medium text-slate-700 mb-1">
                  Amount (USD)
                </label>
                <input
                  id="invoice-amount"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={amountDollars}
                  onChange={(e) => setAmountDollars(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
              <div className="sm:col-span-3">
                <label htmlFor="invoice-due" className="block text-xs font-medium text-slate-700 mb-1">
                  Due Date
                </label>
                <input
                  id="invoice-due"
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={creating || !effectiveUnitId}
                  className="w-full rounded-lg bg-teal-700 text-white px-4 py-2 text-sm font-medium hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  {creating ? 'Creating...' : 'Issue Invoice'}
                </button>
              </div>
            </div>
          </form>
        )}

        {visibleInvoices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No {statusFilter === 'All' ? '' : statusFilter.toLowerCase() + ' '}rent invoices.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleInvoices.map((inv) => {
              const badge =
                INVOICE_BADGES[inv.status] ||
                'bg-slate-100 text-slate-700 border-slate-200';
              const dueStr = inv.due_date ? String(inv.due_date).slice(0, 10) : '';
              return (
                <div
                  key={inv.id}
                  className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-teal-50/20 transition"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs text-slate-500">#{inv.id}</span>
                      <span className="text-base font-semibold text-slate-900">
                        {formatCurrency(inv.amount_cents)}
                      </span>
                      {inv.unit_number && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-teal-50 text-teal-800 border border-teal-200">
                          {inv.unit_number}
                        </span>
                      )}
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${badge}`}>
                        {inv.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      Due {dueStr}
                      {inv.tenant_name ? ` · ${inv.tenant_name}` : ''}
                      {inv.payment_method ? ` · ${inv.payment_method}` : ''}
                      {inv.payment_ref && (
                        <span className="ml-1.5 font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                          {inv.payment_ref}
                        </span>
                      )}
                    </p>
                  </div>

                  {inv.status !== 'Paid' && (
                    <button
                      type="button"
                      disabled={payingId === inv.id}
                      onClick={() => {
                        setGatewayError('');
                        setSimulateOutcome('SUCCESS');
                        setGatewayInvoice(inv);
                      }}
                      className="rounded-lg bg-[#0369A1] text-white px-4 py-2 text-xs font-medium hover:bg-sky-800 disabled:opacity-50 transition cursor-pointer self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-700"
                    >
                      {payingId === inv.id ? 'Processing...' : 'Pay Rent'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {gatewayInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="gateway-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGatewayInvoice(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleConfirmGatewayPay}
            className="w-full max-w-md rounded-2xl bg-white border border-teal-100 shadow-xl overflow-hidden"
          >
            <div className="px-6 py-4 bg-teal-700 text-white flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-teal-100 font-medium">
                  PropFlow Sandbox Gateway
                </p>
                <h3 id="gateway-title" className="text-base font-semibold">
                  Invoice #{gatewayInvoice.id} · {formatCurrency(gatewayInvoice.amount_cents)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setGatewayInvoice(null)}
                aria-label="Close payment gateway"
                className="text-teal-100 hover:text-white text-xl leading-none cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="p-6 space-y-4">
              {gatewayError && (
                <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {gatewayError}
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Select Payment Method
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map((m) => {
                    const selected = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`rounded-xl border p-2.5 text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                          selected
                            ? 'border-teal-700 bg-teal-50/60 ring-1 ring-teal-700'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <span className="block text-xs font-semibold text-slate-900">
                          {m.label}
                        </span>
                        <span className="block text-[10px] text-slate-500 mt-0.5">
                          {m.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Simulated Gateway Response
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSimulateOutcome('SUCCESS')}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                      simulateOutcome === 'SUCCESS'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Approve (200 OK)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulateOutcome('FAILED')}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition cursor-pointer ${
                      simulateOutcome === 'FAILED'
                        ? 'border-red-600 bg-red-50 text-red-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Decline (402)
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-500">
                No raw card numbers are collected or stored. Protected by server-side <code className="font-mono">Idempotency-Key</code>.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setGatewayInvoice(null)}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payingId === gatewayInvoice.id}
                  className="rounded-lg bg-[#0369A1] text-white px-4 py-2 text-xs font-medium hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
                >
                  {payingId === gatewayInvoice.id
                    ? 'Processing...'
                    : `Pay ${formatCurrency(gatewayInvoice.amount_cents)}`}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
