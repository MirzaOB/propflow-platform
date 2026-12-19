'use client';

import { useState } from 'react';
import { api } from '../lib/api';

function formatCurrency(cents) {
  return `$${((Number(cents) || 0) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function AnalyticsSection({ analytics }) {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  if (!analytics) return null;

  const sla = analytics.sla || {};
  const satisfaction = analytics.satisfaction || {};
  const amenityUsage = analytics.amenityUsage || [];
  const revenue = analytics.revenue || {};

  const maxBookings = Math.max(
    1,
    ...amenityUsage.map((a) => Number(a.total_bookings) || 0)
  );
  const collected = Number(revenue.collected_cents) || 0;
  const pending = Number(revenue.pending_cents) || 0;
  const totalRevenue = Math.max(1, collected + pending);
  const collectedPct = Math.round((collected / totalRevenue) * 100);

  async function handleExport() {
    setError('');
    setExporting(true);
    try {
      await api.exportAnalyticsCsv();
    } catch (err) {
      setError(err.message || 'CSV export failed');
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="bg-white/90 backdrop-blur-sm rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Operations &amp; Revenue Analytics
          </h2>
          <p className="text-xs text-slate-600">
            SLA compliance, amenity utilization, and rent collection summary
          </p>
        </div>
        <button
          type="button"
          disabled={exporting}
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 disabled:opacity-50 transition cursor-pointer self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
        >
          <svg
            className="w-3.5 h-3.5"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={2}
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"
            />
          </svg>
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mx-5 mt-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              SLA &le; 48h Compliance
            </span>
            <span className="text-sm font-semibold text-teal-700">
              {sla.slaRate ?? 0}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-teal-700 transition-all duration-300"
              style={{ width: `${Math.min(100, Number(sla.slaRate) || 0)}%` }}
            />
          </div>
          <p className="text-xs text-slate-600">
            {sla.within48hCount ?? 0} of {sla.completedCount ?? 0} completed
            within 48h
            {sla.avgHours !== null && sla.avgHours !== undefined
              ? ` · Avg ${sla.avgHours}h`
              : ''}
          </p>
          <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs">
            <span className="text-slate-600 font-medium">Tenant Satisfaction</span>
            <span className="font-semibold text-teal-700">
              {satisfaction.avgRating ? `${satisfaction.avgRating} / 5` : 'No ratings'}{' '}
              {satisfaction.ratedCount ? `(${satisfaction.ratedCount})` : ''}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
          <span className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Amenity Utilization
          </span>
          {amenityUsage.length === 0 ? (
            <p className="text-xs text-slate-500">No amenity data.</p>
          ) : (
            <div className="space-y-2">
              {amenityUsage.map((item) => {
                const total = Number(item.total_bookings) || 0;
                const pct = Math.round((total / maxBookings) * 100);
                return (
                  <div key={item.amenity_name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">
                        {item.amenity_name}
                      </span>
                      <span className="text-slate-600">
                        {total} bookings ({item.checked_in_count ?? 0} checked in)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0369A1]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Rent Collection
            </span>
            <span className="text-sm font-semibold text-emerald-700">
              {collectedPct}%
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-amber-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${collectedPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Collected: {formatCurrency(collected)}</span>
            <span>Pending: {formatCurrency(pending)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
