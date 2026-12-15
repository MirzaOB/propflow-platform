'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import MaintenanceSection from '../../components/MaintenanceSection';

export default function MaintenancePage() {
  const { user, requests, properties, units, staffList, refresh } = useApp();
  const [search, setSearch] = useState('');

  const query = search.trim().toLowerCase();
  const filtered = query
    ? requests.filter(
        (r) =>
          String(r.request_id).includes(query) ||
          (r.issue_description || '').toLowerCase().includes(query) ||
          (r.unit_number || '').toLowerCase().includes(query) ||
          (r.assigned_staff_name || '').toLowerCase().includes(query)
      )
    : requests;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="maint-search" className="sr-only">
            Search maintenance requests
          </label>
          <input
            id="maint-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, issue, unit, or staff..."
            className="w-full rounded-xl border border-teal-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>
        {filtered[0] && (
          <Link
            href={`/maintenance/${filtered[0].request_id}`}
            className="text-xs font-medium text-teal-700 hover:text-teal-900 self-start sm:self-auto"
          >
            Inspect latest request #{filtered[0].request_id} &rarr;
          </Link>
        )}
      </div>

      <MaintenanceSection
        requests={filtered}
        properties={properties}
        units={units}
        staffList={staffList}
        userRole={user?.role}
        onRefresh={refresh}
      />
    </div>
  );
}
