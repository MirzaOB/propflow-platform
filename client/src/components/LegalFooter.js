'use client';

import { useState } from 'react';

const DOCS = {
  privacy: {
    title: 'Privacy Policy',
    body: [
      'PropFlow collects only the account, tenancy, maintenance, amenity booking, and billing information required to operate your property workspace.',
      'Multi-tenant owner isolation ensures owners, tenants, and staff only access records belonging to their authorized organization. We never sell personal data to third parties.',
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    body: [
      'By signing in to PropFlow Property SaaS, you agree to use maintenance, amenity booking, and payment workflows strictly for authorized property operations.',
      'Property owners are responsible for accurate unit, staff, and rent invoice records.',
    ],
  },
  rights: {
    title: 'User Rights & Data Protection',
    body: [
      'You have the right to view, update, and request correction or deletion of your account and operational records through your Property Owner or Super Admin.',
      'All passwords are salted and hashed, and session tokens are used solely for authenticated access.',
    ],
  },
};

export default function LegalFooter({ compact = false }) {
  const [openKey, setOpenKey] = useState(null);
  const active = openKey ? DOCS[openKey] : null;

  return (
    <>
      <footer
        className={
          compact
            ? 'pt-2 text-center text-xs text-slate-500 space-y-1.5'
            : 'border-t border-slate-200/80 bg-white/75 backdrop-blur-sm px-4 sm:px-6 lg:px-8 py-4'
        }
      >
        <div
          className={
            compact
              ? 'flex flex-col items-center gap-1.5'
              : 'max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500'
          }
        >
          <p>© {new Date().getFullYear()} PropFlow Property SaaS. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setOpenKey('privacy')}
              className="cursor-pointer hover:text-teal-700 transition"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setOpenKey('terms')}
              className="cursor-pointer hover:text-teal-700 transition"
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => setOpenKey('rights')}
              className="cursor-pointer hover:text-teal-700 transition"
            >
              User Rights
            </button>
          </div>
        </div>
      </footer>

      {active && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900">{active.title}</h2>
              <button
                type="button"
                onClick={() => setOpenKey(null)}
                aria-label="Close legal dialog"
                className="cursor-pointer p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
              {active.body.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setOpenKey(null)}
                className="cursor-pointer px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
