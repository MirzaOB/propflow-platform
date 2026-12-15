'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api, setToken } from '../lib/api';
import LegalFooter from './LegalFooter';

const DEMO_USERS = [
  {
    label: 'Tenant',
    email: 'tenant@demo.com',
    password: 'password123',
    badge: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
  },
  {
    label: 'Owner',
    email: 'owner@demo.com',
    password: 'password123',
    badge: 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100',
  },
  {
    label: 'Super Admin',
    email: 'admin@demo.com',
    password: 'password123',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100',
  },
  {
    label: 'Staff',
    email: 'staff@demo.com',
    password: 'password123',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  },
];

export default function AuthView({ onAuthSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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

  async function handleDemoLogin(demo) {
    setError('');
    setLoading(true);
    try {
      const res = await api.login(demo.email, demo.password);
      if (res?.token) setToken(res.token);
      onAuthSuccess(res?.user || res);
    } catch (err) {
      setError(err.message || `Demo login failed for ${demo.email}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-gradient-to-br from-[#F0FDFA] via-white to-sky-50">
      <div className="w-full max-w-md space-y-4">
        <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-teal-100 p-6 sm:p-8">
          <div className="mb-6 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-200/70 text-xs font-medium mb-3">
              <span className="h-2 w-2 rounded-full bg-teal-600" aria-hidden="true" />
              Property Operations SaaS
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              PropFlow SaaS Login
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Sign in for Owners, Tenants, Staff, and Super Admin
            </p>
          </div>

          {error && (
            <div role="alert" className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 mb-1">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-teal-700 text-white py-2.5 text-sm font-medium hover:bg-teal-800 disabled:opacity-50 transition cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign In to Property SaaS'}
            </button>
          </form>
        </div>

        <div className="bg-white/90 rounded-2xl border border-teal-200/80 p-4 shadow-sm flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Buy &amp; Rent Property Website
            </p>
            <p className="text-xs text-slate-600">
              Looking for a home? Browse listings, register, &amp; contact owners.
            </p>
          </div>
          <Link
            href="/explore"
            className="rounded-lg bg-[#0369A1] px-3.5 py-2 text-xs font-medium text-white hover:bg-sky-800 shrink-0 transition"
          >
            Open Portal &rarr;
          </Link>
        </div>

        <LegalFooter compact />
      </div>
    </div>
  );
}
