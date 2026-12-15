'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { api } from '../../lib/api';

export default function StaffPage() {
  const { user, staffList, requests, refresh } = useApp();
  const isOwner = ['owner', 'super_admin'].includes((user?.role || '').toLowerCase());

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('password123');
  const [upiId, setUpiId] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  if (!isOwner) {
    return (
      <div className="bg-white/90 rounded-2xl border border-teal-100 p-8 text-center text-sm text-slate-600">
        Staff management is restricted to Property Owners.
      </div>
    );
  }

  const activeAssigned = requests.filter(
    (r) => r.assigned_staff_id && r.status !== 'Completed'
  ).length;
  const unassignedOpen = requests.filter(
    (r) => !r.assigned_staff_id && r.status !== 'Completed'
  ).length;

  async function handleAddStaff(e) {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      await api.createStaff({
        name: name.trim(),
        email: email.trim(),
        password: password || 'password123',
        ...(upiId.trim() ? { upi_id: upiId.trim() } : {}),
        ...(bankAccount.trim() ? { bank_account: bankAccount.trim() } : {}),
      });
      setSuccess(`Added staff member ${name.trim()}.`);
      setName('');
      setEmail('');
      setUpiId('');
      setBankAccount('');
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to add staff member');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(member) {
    setError('');
    setSuccess('');
    setRemovingId(member.id);
    try {
      await api.deleteStaff(member.id);
      setSuccess(`Removed ${member.name}.`);
      await refresh();
    } catch (err) {
      setError(err.message || 'Failed to remove staff member');
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white/90 rounded-2xl border border-teal-100 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Maintenance Staff</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1">{staffList.length}</p>
        </div>
        <div className="bg-white/90 rounded-2xl border border-sky-200/80 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Active Assigned Tasks</p>
          <p className="text-2xl font-semibold text-sky-700 mt-1">{activeAssigned}</p>
        </div>
        <div className="bg-white/90 rounded-2xl border border-amber-200/80 p-4 shadow-sm">
          <p className="text-xs text-slate-600">Unassigned Open Tasks</p>
          <p className="text-2xl font-semibold text-amber-700 mt-1">{unassignedOpen}</p>
        </div>
      </div>

      <form
        onSubmit={handleAddStaff}
        className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm space-y-3"
      >
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Add Staff Member</h2>
          <p className="text-xs text-slate-600">
            Create a maintenance staff account so they can be assigned to repair requests.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label htmlFor="s-name" className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="s-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jordan Lee"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label htmlFor="s-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              id="s-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jordan.staff@demo.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label htmlFor="s-pass" className="block text-xs font-medium text-slate-700 mb-1">
              Temporary Password
            </label>
            <input
              id="s-pass"
              type="text"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label htmlFor="s-upi" className="block text-xs font-medium text-slate-700 mb-1">
              UPI ID (Optional)
            </label>
            <input
              id="s-upi"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="e.g. jordan@okaxis"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label htmlFor="s-bank" className="block text-xs font-medium text-slate-700 mb-1">
              Bank Account (Optional)
            </label>
            <input
              id="s-bank"
              type="text"
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="e.g. Acct ****1234 / IFSC"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer"
          >
            {busy ? 'Adding...' : 'Add Staff'}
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
        {staffList.map((member) => {
          const memberTasks = requests.filter((r) => r.assigned_staff_id === member.id);
          const activeCount = memberTasks.filter((r) => r.status !== 'Completed').length;
          const completedCount = memberTasks.filter((r) => r.status === 'Completed').length;
          const initials = (member.name || 'S')
            .split(' ')
            .map((p) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();

          return (
            <div
              key={member.id}
              className="bg-white/90 rounded-2xl border border-teal-100 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold text-xs flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-slate-900 truncate">{member.name}</h3>
                    <p className="text-xs text-slate-500 truncate">{member.email}</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                  Staff
                </span>
              </div>

              {(member.upi_id || member.bank_account) && (
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-[11px] text-slate-600 space-y-0.5">
                  {member.upi_id && <p>UPI: <span className="font-mono text-slate-800">{member.upi_id}</span></p>}
                  {member.bank_account && <p>Bank: <span className="font-mono text-slate-800">{member.bank_account}</span></p>}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                  <p className="text-base font-semibold text-slate-900">{activeCount}</p>
                  <p className="text-[11px] text-slate-600">Active Tasks</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                  <p className="text-base font-semibold text-slate-900">{completedCount}</p>
                  <p className="text-[11px] text-slate-600">Completed</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <Link
                  href="/maintenance"
                  className="text-xs font-medium text-teal-700 hover:text-teal-900"
                >
                  Assign tasks &rarr;
                </Link>
                <button
                  type="button"
                  disabled={removingId === member.id}
                  onClick={() => handleRemove(member)}
                  className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 transition cursor-pointer"
                >
                  {removingId === member.id ? 'Removing...' : 'Remove'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
