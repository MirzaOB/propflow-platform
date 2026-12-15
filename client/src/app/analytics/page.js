'use client';

import { useApp } from '../../context/AppContext';
import DashboardCards from '../../components/DashboardCards';
import AnalyticsSection from '../../components/AnalyticsSection';

export default function AnalyticsPage() {
  const { user, dashboard, analytics } = useApp();
  const role = (user?.role || '').toLowerCase();

  if (role !== 'owner' && role !== 'staff' && role !== 'super_admin') {
    return (
      <div className="bg-white/90 rounded-2xl border border-teal-100 p-8 text-center text-sm text-slate-600">
        Analytics &amp; Reports are available to Property Owners and Staff.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DashboardCards dashboard={dashboard} />
      <AnalyticsSection analytics={analytics} />
    </div>
  );
}
