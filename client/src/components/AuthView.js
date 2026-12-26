'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api, setToken } from '../lib/api';
import LegalFooter from './LegalFooter';

function EyeIcon({ open }) {
  async function handleDemoLogin(acct) {
    setEmail(acct.email);
    setPassword(acct.password);
    setError('');
    setLoading(true);
    try {
      const res = await api.login(acct.email, acct.password);
      if (res?.token) setToken(res.token);
      onAuthSuccess(res?.user || res);
    } catch (err) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true" className="w-4 h-4">
      {open ? (
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.58 10.58a2 2 0 002.84 2.84M9.88 4.24A9.12 9.12 0 0112 4c5 0 9.27 3.11 11 7.5a11.83 11.83 0 01-2.56 3.89M6.61 6.61A11.84 11.84 0 001 11.5C2.73 15.89 7 19 12 19a9.77 9.77 0 004.12-.9" />
      ) : (
        <>
          <path strokeLinecap="round" strokeLinejoin="round" d="M1 12s4-7.5 11-7.5S23 12 23 12s-4 7.5-11 7.5S1 12 1 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

const HIGHLIGHTS = [
  'Real-time maintenance tracking & SLA alerts',
  'Conflict-free amenity booking & check-in/out',
  'Isolated owner, tenant, staff & billing portals',
];

const DEMO_ACCOUNTS = [
  { label: 'Owner', email: 'owner@demo.com', password: 'password123' },
  { label: 'Tenant', email: 'tenant@demo.com', password: 'password123' },
  { label: 'Staff', email: 'staff@demo.com', password: 'password123' },
  { label: 'Admin', email: 'admin@demo.com', password: 'password123' },
];

export default function AuthView({ onAuthSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.login(email, password);
      if (res?.token) setToken(res.token);
      onAuthSuccess(res?.user || res);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin(acct) {
    setEmail(acct.email);
    setPassword(acct.password);
    setError('');
    setLoading(true);
    try {
      const res = await api.login(acct.email, acct.password);
      if (res?.token) setToken(res.token);
      onAuthSuccess(res?.user || res);
    } catch (err) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10 bg-gradient-to-br from-[#F0FDFA] via-white to-[#E6F4F9]">
      <div className="w-full max-w-4xl space-y-5">
        <div className="bg-white/95 backdrop-blur-md rounded-3xl shadow-lg shadow-teal-900/5 border border-teal-100 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Brand Panel */}
          <div className="lg:col-span-5 bg-gradient-to-br from-[#0F766E] via-[#0D6E6E] to-[#0369A1] text-white p-7 sm:p-9 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center font-bold text-sm">
                  PF
                </div>
                <div>
                  <p className="text-sm font-bold leading-none">PropFlow</p>
                  <p className="text-[11px] text-teal-100 mt-0.5">Property Operations SaaS</p>
                </div>
              </div>

              <div className="pt-2">
                <h1 className="text-2xl font-bold tracking-tight leading-snug">
                  Manage properties, units &amp; maintenance in real time.
                </h1>
                <p className="text-xs text-teal-50/90 mt-2 leading-relaxed">
                  Centralized workspace for property owners, tenants, maintenance staff, and super admins.
                </p>
              </div>

              <ul className="space-y-2.5 pt-2">
                {HIGHLIGHTS.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs text-teal-50">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="w-4 h-4 text-teal-200 shrink-0 mt-0.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/20 p-4 space-y-2.5">
              <p className="text-xs font-semibold text-white">Looking to Rent or Buy a Home?</p>
              <p className="text-[11px] text-teal-50/90 leading-relaxed">
                Browse Indian &amp; global listings, inspect WebP galleries, and contact owners directly.
              </p>
              <Link
                href="/explore"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0F766E] px-3.5 py-2 text-xs font-semibold hover:bg-teal-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <span>Open Buy &amp; Rent Portal</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M13 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          </div>

          {/* Right Sign-In Form */}
          <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
            <div className="mb-6">
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Sign in to your workspace
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your Owner, Tenant, Staff, or Super Admin credentials.
              </p>
            </div>

            {error && (
              <div role="alert" className="mb-4 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 transition"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-3.5 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition"
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="cursor-pointer w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-white py-2.5 text-sm font-semibold shadow-sm disabled:opacity-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                {loading ? 'Signing in...' : 'Sign In to Property SaaS'}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="font-semibold text-slate-700">Demo Credentials (Evaluators)</span>
                <span>Password: <code className="font-mono text-slate-700">password123</code></span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.label}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoLogin(acct)}
                    title={acct.email}
                    className="cursor-pointer rounded-lg border border-teal-200 bg-teal-50/70 hover:bg-teal-100 px-2.5 py-1.5 text-[11px] font-semibold text-teal-900 transition disabled:opacity-50"
                  >
                    {acct.label}
                  </button>
                ))}
              </div>
            </div>

            <p className="mt-5 text-[11px] text-slate-500 leading-relaxed">
              Need a public marketplace account to buy, rent, or list properties?{' '}
              <Link href="/explore" className="font-semibold text-teal-700 hover:underline">
                Go to PropFlow Homes
              </Link>
              .
            </p>
          </div>
        </div>

        <LegalFooter compact />
      </div>
    </div>
  );
}
