'use client';

export default function DashboardCards({ dashboard }) {
  const pending = dashboard?.maintenance?.pending ?? 0;
  const inProgress = dashboard?.maintenance?.inProgress ?? 0;
  const completed = dashboard?.maintenance?.completed ?? 0;
  const completionRate = dashboard?.maintenance?.completionRate ?? 0;
  const avgResolutionHours = dashboard?.maintenance?.avgResolutionHours ?? null;
  const activeBookings = dashboard?.bookings?.active ?? 0;

  const cards = [
    {
      label: 'Pending Requests',
      value: pending,
      dot: 'bg-amber-500',
      border: 'border-amber-200/70',
    },
    {
      label: 'In Progress',
      value: inProgress,
      dot: 'bg-sky-600',
      border: 'border-sky-200/70',
    },
    {
      label: 'Completed',
      value: completed,
      dot: 'bg-emerald-600',
      border: 'border-emerald-200/70',
    },
    {
      label: 'Completion Rate',
      value: `${Math.round(Number(completionRate) || 0)}%`,
      dot: 'bg-teal-700',
      border: 'border-teal-200/70',
    },
    {
      label: 'Avg Resolution',
      value:
        avgResolutionHours !== null && avgResolutionHours !== undefined
          ? `${avgResolutionHours}h`
          : '—',
      sublabel: 'Target ≤ 48h',
      dot: 'bg-indigo-600',
      border: 'border-indigo-200/70',
    },
    {
      label: 'Active Bookings',
      value: activeBookings,
      dot: 'bg-cyan-600',
      border: 'border-cyan-200/70',
    },
  ];

  return (
    <section aria-label="Dashboard overview">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className={`bg-white/90 backdrop-blur-sm rounded-xl border ${card.border} p-4 shadow-sm flex flex-col justify-between transition duration-200 hover:shadow-md`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">
                {card.label}
              </span>
              <span
                className={`h-2.5 w-2.5 rounded-full ${card.dot} shrink-0`}
                aria-hidden="true"
              />
            </div>
            <div className="mt-2.5">
              <p className="text-2xl font-semibold tracking-tight text-slate-900">
                {card.value}
              </p>
              {card.sublabel && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {card.sublabel}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
