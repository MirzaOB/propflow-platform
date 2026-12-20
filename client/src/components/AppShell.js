'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import LegalFooter from './LegalFooter';

const ROLE_STYLES = {
  tenant: 'bg-sky-50 text-sky-800 border-sky-200',
  owner: 'bg-teal-50 text-teal-800 border-teal-200',
  staff: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  super_admin: 'bg-indigo-50 text-indigo-800 border-indigo-200',
};

const NAV_ITEMS = [
  { href: '/owners', label: 'Owners', roles: ['super_admin'], icon: 'users' },
  { href: '/', label: 'Overview', roles: ['owner', 'tenant', 'staff'], icon: 'home' },
  { href: '/properties', label: 'Properties', roles: ['owner', 'staff'], icon: 'building' },
  { href: '/units', label: 'Units', roles: ['owner', 'staff'], icon: 'door' },
  { href: '/tenants', label: 'Tenants', roles: ['owner'], icon: 'users' },
  { href: '/staff', label: 'Staff', roles: ['owner'], icon: 'wrench' },
  { href: '/maintenance', label: 'Maintenance', roles: ['owner', 'tenant', 'staff'], icon: 'wrench' },
  { href: '/amenities', label: 'Amenities', roles: ['owner', 'tenant', 'staff'], icon: 'sparkles' },
  { href: '/bookings', label: 'Bookings', roles: ['owner', 'tenant', 'staff'], icon: 'calendar' },
  { href: '/payments', label: 'Payments', roles: ['owner', 'tenant', 'staff'], icon: 'cash' },
  { href: '/analytics', label: 'Analytics', roles: ['owner', 'staff'], icon: 'chart' },
  { href: '/notifications', label: 'Notifications', roles: ['owner', 'tenant', 'staff'], icon: 'bell' },
  { href: '/settings', label: 'Settings', roles: ['owner', 'tenant', 'staff', 'super_admin'], icon: 'cog' },
];

const ROUTE_TITLES = {
  '/': 'Overview',
  '/owners': 'Owner Management (Super Admin)',
  '/properties': 'Properties',
  '/units': 'Units',
  '/tenants': 'Tenants',
  '/staff': 'Staff Management',
  '/maintenance': 'Maintenance Requests',
  '/amenities': 'Amenities',
  '/bookings': 'Amenity Bookings',
  '/payments': 'Rent Payments',
  '/analytics': 'Analytics & Reports',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
};

function NavIcon({ name }) {
  const paths = {
    home: 'M2.25 12 11.204 3.045c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75',
    building: 'M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75',
    door: 'M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15',
    users: 'M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z',
    wrench: 'M11.42 15.17 17.25 21A2.652 2.652 0 0 0 21 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 1 1-3.586-3.586l6.837-5.63',
    sparkles: 'M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z',
    calendar: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5',
    cash: 'M2.25 18.75a60.07 60.07 0 0 1 15.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 0 1 3 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75',
    chart: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z',
    bell: 'M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0',
    cog: 'M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z',
  };
  return (
    <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={paths[name] || paths.home} />
    </svg>
  );
}

export default function AppShell({ children }) {
  const pathname = usePathname();
  const {
    user,
    sseConnected,
    notifications,
    unreadCount,
    loadError,
    refresh,
    logout,
    markRead,
    markAllRead,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  const role = (user?.role || 'tenant').toLowerCase();
  const roleBadge = ROLE_STYLES[role] || 'bg-slate-100 text-slate-700 border-slate-200';
  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(role));

  const isMaintenanceDetail = pathname.startsWith('/maintenance/') && pathname !== '/maintenance';
  const pageTitle = isMaintenanceDetail
    ? 'Maintenance Details'
    : ROUTE_TITLES[pathname] || 'PropFlow';

  const breadcrumbs = isMaintenanceDetail
    ? [
        { label: 'Overview', href: '/' },
        { label: 'Maintenance', href: '/maintenance' },
        { label: `Request #${pathname.split('/').pop()}`, href: pathname },
      ]
    : pathname === '/'
    ? [{ label: 'Overview', href: '/' }]
    : [
        { label: 'Overview', href: '/' },
        { label: pageTitle, href: pathname },
      ];

  return (
    <div className="min-h-screen bg-[#F0FDFA] flex">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-white/95 backdrop-blur-md border-r border-teal-100 transition-all duration-200 lg:static ${
          collapsed ? 'lg:w-16' : 'lg:w-60'
        } ${mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="h-16 px-4 border-b border-teal-100 flex items-center justify-between gap-2 shrink-0">
          <Link href="/" className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-sm">
              <NavIcon name="building" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block text-sm font-semibold text-slate-900 truncate">
                  PropFlow
                </span>
                <span className="block text-[11px] text-slate-500 truncate">
                  Property SaaS
                </span>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d={collapsed ? 'm8.25 4.5 7.5 7.5-7.5 7.5' : 'm15.75 19.5-7.5-7.5 7.5-7.5'} />
            </svg>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1">
          {visibleNav.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  active
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-teal-50/80 hover:text-teal-900'
                }`}
              >
                <NavIcon name={item.icon} />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && item.href === '/notifications' && unreadCount > 0 && (
                  <span
                    className={`ml-auto px-1.5 py-0.5 text-[10px] font-semibold rounded-full ${
                      active ? 'bg-white/20 text-white' : 'bg-teal-100 text-teal-800'
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="p-3 border-t border-teal-100 text-xs text-slate-600">
            <p className="font-medium text-slate-900 truncate">{user?.name}</p>
            <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
          </div>
        )}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-teal-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                </svg>
              </button>
              <div className="min-w-0">
                <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500">
                  {breadcrumbs.map((b, idx) => (
                    <span key={b.href} className="flex items-center gap-1.5">
                      {idx > 0 && <span aria-hidden="true">/</span>}
                      <Link href={b.href} className="hover:text-teal-700 transition">
                        {b.label}
                      </Link>
                    </span>
                  ))}
                </nav>
                <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                  {pageTitle}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                  sseConnected
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    sseConnected
                      ? 'bg-emerald-500 animate-pulse motion-reduce:animate-none'
                      : 'bg-amber-500'
                  }`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{sseConnected ? 'Live' : 'Connecting'}</span>
              </div>

              {role !== 'super_admin' && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  aria-label="Notifications"
                  aria-expanded={bellOpen}
                  className="relative p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <NavIcon name="bell" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-700 text-white text-[10px] font-semibold flex items-center justify-center">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-lg z-30 overflow-hidden">
                    <div className="px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900">
                        Notifications ({unreadCount} unread)
                      </span>
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={markAllRead}
                            className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer"
                          >
                            Mark all
                          </button>
                        )}
                        <Link
                          href="/notifications"
                          onClick={() => setBellOpen(false)}
                          className="text-xs font-medium text-sky-700 hover:text-sky-900"
                        >
                          View all
                        </Link>
                      </div>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <p className="px-3.5 py-6 text-center text-xs text-slate-500">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <div
                            key={n.id}
                            className={`px-3.5 py-2.5 text-xs ${n.is_read ? 'bg-white' : 'bg-teal-50/40'}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-medium text-slate-900">{n.title}</p>
                              {!n.is_read && (
                                <button
                                  type="button"
                                  onClick={() => markRead(n.id)}
                                  className="text-[11px] font-medium text-teal-700 hover:text-teal-900 shrink-0 cursor-pointer"
                                >
                                  Read
                                </button>
                              )}
                            </div>
                            <p className="text-slate-600 mt-0.5">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              )}

              {role === 'super_admin' && (
                <Link
                  href="/explore"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0369A1] px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-800 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0369A1]"
                >
                  <span>Buy &amp; Rent Website</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="w-3.5 h-3.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M7 7h10v10" />
                  </svg>
                </Link>
              )}

              <div className="hidden md:flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${roleBadge}`}>
                  {role}
                </span>
              </div>

              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {loadError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center justify-between gap-4"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={refresh}
                className="rounded-md bg-red-100 px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-200 transition cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}
          {children}
        </main>
        <LegalFooter />
      </div>
    </div>
  );
}
