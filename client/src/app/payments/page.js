'use client';

import { useApp } from '../../context/AppContext';
import PaymentsSection from '../../components/PaymentsSection';
import StaffPayoutsSection from '../../components/StaffPayoutsSection';

export default function PaymentsPage() {
  const { user, invoices, units, staffList, staffPayouts, refresh } = useApp();
  const role = (user?.role || '').toLowerCase();
  const showRentInvoices = role === 'owner' || role === 'tenant' || role === 'super_admin';
  const showStaffPayouts = role === 'owner' || role === 'staff' || role === 'super_admin';

  return (
    <div className="space-y-6">
      {showRentInvoices && (
        <PaymentsSection
          invoices={invoices}
          units={units}
          userRole={user?.role}
          onRefresh={refresh}
        />
      )}
      {showStaffPayouts && (
        <StaffPayoutsSection
          payouts={staffPayouts}
          staffList={staffList}
          userRole={user?.role}
          onRefresh={refresh}
        />
      )}
    </div>
  );
}
