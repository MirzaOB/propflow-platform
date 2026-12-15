'use client';

import { useState } from 'react';
import { useApp } from '../../context/AppContext';

export default function NotificationsPage() {
  const { notifications, unreadCount, markRead, markAllRead } = useApp();
  const [filter, setFilter] = useState('All');

  const visible =
    filter === 'Unread'
      ? notifications.filter((n) => !n.is_read)
      : notifications;

  return (
    <div className="bg-white/90 rounded-2xl border border-teal-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Notifications</h2>
          <p className="text-xs text-slate-600">
            Live updates on maintenance, amenity bookings, and rent invoices ({unreadCount} unread)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1" role="group" aria-label="Filter notifications">
            {['All', 'Unread'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                  filter === tab
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllRead}
              className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100 transition cursor-pointer"
            >
              Mark all read
            </button>
          )}
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {visible.length === 0 ? (
          <div className="px-5 py-12 text-center space-y-1">
            <p className="text-sm font-medium text-slate-700">
              {filter === 'Unread' ? 'No unread notifications' : 'No notifications yet'}
            </p>
            <p className="text-xs text-slate-500">
              You are all caught up. Updates appear here automatically in real time.
            </p>
          </div>
        ) : (
          visible.map((n) => (
            <div
              key={n.id}
              className={`px-5 py-4 flex items-start justify-between gap-4 transition ${
                n.is_read ? 'bg-white' : 'bg-teal-50/40'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && (
                    <span className="h-2 w-2 rounded-full bg-teal-600 shrink-0" aria-label="Unread" />
                  )}
                  <p className="text-sm font-medium text-slate-900">{n.title}</p>
                </div>
                <p className="text-xs text-slate-600">{n.message}</p>
                <p className="text-[11px] text-slate-400">
                  {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                </p>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0 cursor-pointer"
                >
                  Mark read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
