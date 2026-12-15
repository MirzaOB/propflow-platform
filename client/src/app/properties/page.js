'use client';

import Link from 'next/link';
import { useApp } from '../../context/AppContext';

export default function PropertiesPage() {
  const { user, properties, units, amenities, requests } = useApp();
  const isOwner = (user?.role || '').toLowerCase() === 'owner';
  const visibleProperties = isOwner
    ? properties.filter((p) => p.owner_id === user?.id)
    : properties;

  return (
    <div className="space-y-6">
      <div className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Your Properties</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Overview of managed buildings, unit occupancy, shared amenities, and open repairs.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-medium bg-teal-50 text-teal-800 border border-teal-200 self-start sm:self-auto">
          {visibleProperties.length} propert{visibleProperties.length === 1 ? 'y' : 'ies'}
        </span>
      </div>

      {visibleProperties.length === 0 ? (
        <div className="bg-white/90 rounded-2xl border border-teal-100 p-10 text-center text-sm text-slate-500">
          No properties found yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleProperties.map((prop) => {
            const propUnits = units.filter((u) => u.property_id === prop.id);
            const occupied = propUnits.filter((u) => u.is_active).length;
            const propAmenities = amenities.filter((a) => a.property_id === prop.id);
            const openMaint = requests.filter(
              (r) => r.property_id === prop.id && r.status !== 'Completed'
            ).length;

            return (
              <div
                key={prop.id}
                className="bg-white/90 rounded-2xl border border-teal-100 p-6 shadow-sm space-y-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center shrink-0">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{prop.name}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {prop.address || 'Residential property'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                    Active
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <Link href="/units" className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 hover:border-teal-300 hover:bg-teal-50/30 transition">
                    <p className="text-lg font-semibold text-slate-900">
                      {occupied}<span className="text-xs font-normal text-slate-500">/{propUnits.length}</span>
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">Units Occupied</p>
                  </Link>
                  <Link href="/amenities" className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 hover:border-teal-300 hover:bg-teal-50/30 transition">
                    <p className="text-lg font-semibold text-slate-900">{propAmenities.length}</p>
                    <p className="text-xs text-slate-600 mt-0.5">Amenities</p>
                  </Link>
                  <Link href="/maintenance" className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 hover:border-teal-300 hover:bg-teal-50/30 transition">
                    <p className="text-lg font-semibold text-slate-900">{openMaint}</p>
                    <p className="text-xs text-slate-600 mt-0.5">Open Issues</p>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
