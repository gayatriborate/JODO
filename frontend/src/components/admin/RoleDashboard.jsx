import React from 'react';

export default function RoleDashboard({
  title,
  subtitle,
  statistics = {},
  dashboard,
  loading,
  error,
  links = [],
  onNavigate,
}) {
  const entries = Object.entries(statistics).filter(([, value]) => value !== undefined);

  return (
    <section>
      <div className="mb-7 rounded-3xl bg-gradient-to-r from-[#101e3b] via-[#1d3157] to-[#304b73] p-6 text-white shadow-xl sm:p-9">
        <p className="text-[10px] font-bold uppercase tracking-[2px] text-saffron-300">JODO {title}</p>
        <h2 className="mt-3 text-2xl font-extrabold sm:text-4xl">{title}</h2>
        <p className="mt-3 max-w-2xl text-sm text-white/70">{subtitle}</p>
      </div>

      {loading && <p role="status" className="mb-4 text-sm text-navy-500">Loading dashboard data...</p>}
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {entries.map(([key, value]) => (
          <div key={key} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
            <p className="text-3xl font-extrabold text-navy-900">{Number(value).toLocaleString('en-IN')}</p>
            <p className="mt-2 text-sm font-bold capitalize text-navy-700">
              {key.replace(/_/g, ' ').replace(/^(total|pending|resolved)/, '$1')}
            </p>
          </div>
        ))}
      </div>

      {links.length > 0 && (
        <div className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {links.map((link) => (
            <button
              key={link.section}
              type="button"
              onClick={() => onNavigate(link.section)}
              className="rounded-2xl border border-navy-100 bg-white p-5 text-left font-bold text-navy-900 shadow-sm hover:border-saffron-200"
            >
              {link.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
          <h3 className="font-extrabold text-navy-900">Recent Activities</h3>
          <div className="mt-4 space-y-3">
            {(dashboard?.recent_activities || []).length === 0 ? (
              <p className="text-sm text-navy-400">{loading ? 'Loading activities...' : 'No recent activities.'}</p>
            ) : dashboard.recent_activities.map((activity) => (
              <div key={activity.id} className="border-b border-navy-50 pb-3 last:border-0">
                <p className="text-sm font-bold text-navy-800">{activity.action}</p>
                <p className="mt-1 text-xs text-navy-400">{activity.actor_name || activity.entity_type}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
          <h3 className="font-extrabold text-navy-900">Recent Registrations</h3>
          <div className="mt-4 space-y-3">
            {(dashboard?.recent_registrations || []).length === 0 ? (
              <p className="text-sm text-navy-400">{loading ? 'Loading registrations...' : 'No registrations found.'}</p>
            ) : dashboard.recent_registrations.map((user) => (
              <div key={user.id} className="border-b border-navy-50 pb-3 last:border-0">
                <p className="text-sm font-bold text-navy-800">{user.name}</p>
                <p className="mt-1 text-xs text-navy-400">{user.email}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
