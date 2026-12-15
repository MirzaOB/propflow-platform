'use client';

import { useState } from 'react';

const ROLE_STYLES = {
  tenant: 'bg-sky-50 text-sky-800 border-sky-200',
  owner: 'bg-teal-50 text-teal-800 border-teal-200',
  staff: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export default function Header({
  user,
  sseConnected,
  notifications = [],
  unreadCount = 0,
  onMarkRead,
  onMarkAllRead,
  onLogout,
}) {
  const [bellOpen, setBellOpen] = useState(false);
  const role = (user?.role || 'tenant').toLowerCase();
  const roleBadge =
    ROLE_STYLES[role] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-teal-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0 shadow-sm">
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.8}
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
              PropFlow
            </h1>
            <p className="text-xs text-slate-600 hidden sm:block truncate">
              Property Maintenance &amp; Amenity Hub
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
          <div
            aria-live="polite"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
              sseConnected
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
            title={
              sseConnected
                ? 'Real-time SSE stream connected'
                : 'Reconnecting to SSE stream'
            }
          >
            <span
              className={`h-2 w-2 rounded-full ${
                sseConnected
                  ? 'bg-emerald-500 animate-pulse motion-reduce:animate-none'
                  : 'bg-amber-500'
              }`}
              aria-hidden="true"
            />
            <span>{sseConnected ? 'Live' : 'Connecting'}</span>
          </div>

          <div className="relative">
            <button
              type="button"
              aria-label={`Notifications (${unreadCount} unread)`}
              aria-expanded={bellOpen}
              onClick={() => setBellOpen((prev) => !prev)}
              className="relative rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.8}
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0"
                />
              </svg>
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-teal-700 text-white text-[10px] font-semibold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {bellOpen && (
              <div
                role="region"
                aria-label="Notifications"
                className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-white border border-teal-100 shadow-lg z-30 overflow-hidden"
              >
                <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    Notifications ({unreadCount} unread)
                  </span>
                  {unreadCount > 0 && onMarkAllRead && (
                    <button
                      type="button"
                      onClick={() => onMarkAllRead()}
                      className="text-[11px] font-medium text-teal-700 hover:text-teal-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded px-1"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-6 text-xs text-slate-500 text-center">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`px-4 py-3 text-xs space-y-1 ${
                          n.is_read ? 'bg-white' : 'bg-teal-50/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {n.title}
                          </span>
                          {!n.is_read && onMarkRead && (
                            <button
                              type="button"
                              onClick={() => onMarkRead(n.id)}
                              className="text-[11px] font-medium text-teal-700 hover:underline shrink-0 cursor-pointer"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                        <p className="text-slate-600">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-sm font-medium text-slate-800">
              {user?.name || user?.email}
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border capitalize whitespace-nowrap ${roleBadge}`}
            >
              {role}
            </span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
