import React from 'react';
import { MapPin, Shield } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { formatAdminScope, translateScopeLabel } from '../../utils/adminScope';
import {
  formatAdminActivityLabel,
  formatAdminActivityMeta,
  isTechnicalActivity,
} from '../../utils/adminActivity';

export default function RoleDashboard({
  title,
  subtitle,
  statistics = {},
  dashboard,
  adminIdentity,
  loading,
  error,
  links = [],
  onNavigate,
}) {
  const { t, intlLocale } = useLanguage();
  const entries = Object.entries(statistics).filter(([, value]) => value !== undefined);
  const scopeSource = dashboard?.assigned_scope
    ? { assigned_scope: dashboard.assigned_scope }
    : adminIdentity;
  const scope = scopeSource ? formatAdminScope(scopeSource) : null;
  const roleDisplay =
    adminIdentity?.role_name ||
    (adminIdentity?.role ? adminIdentity.role.replace(/-/g, ' ') : '') ||
    title.replace(/ Dashboard$/, '');

  return (
    <section>
      <div className="mb-7 rounded-3xl bg-gradient-to-r from-[#101e3b] via-[#1d3157] to-[#304b73] p-6 text-white shadow-xl sm:p-9">
        <p className="text-[10px] font-bold uppercase tracking-[2px] text-saffron-300">JODO {t(title)}</p>
        <h2 className="mt-3 text-2xl font-extrabold sm:text-4xl">{t(title)}</h2>
        <p className="mt-3 max-w-2xl text-sm text-white/70">{t(subtitle)}</p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold capitalize text-white">
            <Shield className="h-3.5 w-3.5 text-saffron-300" />
            {t('Role')}: {t(roleDisplay)}
          </span>

          {scope ? (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                scope.assigned
                  ? 'border-saffron-300/40 bg-saffron-500/20 text-saffron-100'
                  : 'border-amber-300/60 bg-amber-500/25 text-amber-100'
              }`}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-saffron-300" />
              {translateScopeLabel(scope.label, t)}
            </span>
          ) : loading ? (
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs text-white/75">
              {t('Loading assigned scope...')}
            </span>
          ) : null}
        </div>
      </div>

      {loading && <p role="status" className="mb-4 text-sm text-navy-500">{t('Loading dashboard data...')}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{t(error)}</p>}

      <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {entries.map(([key, value]) => (
          <div key={key} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
            <p className="text-3xl font-extrabold text-navy-900">{Number(value).toLocaleString(intlLocale)}</p>
            <p className="mt-2 text-sm font-bold capitalize text-navy-700">
              {t(key.replace(/_/g, ' ').replace(/^(total|pending|resolved)/, '$1'))}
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
              {t(link.label)}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
          <h3 className="font-extrabold text-navy-900">{t('Recent Activities')}</h3>
          <div className="mt-4 space-y-3">
            {(() => {
              const visibleActivities = (dashboard?.recent_activities || []).filter(
                (activity) => !isTechnicalActivity(activity?.action)
              );

              if (visibleActivities.length === 0) {
                return (
                  <p className="text-sm text-navy-400">
                    {loading ? t('Loading activities...') : t('No recent management activities.')}
                  </p>
                );
              }

              return visibleActivities.map((activity) => (
                <div key={activity.id} className="border-b border-navy-50 pb-3 last:border-0">
                  <p className="text-sm font-bold text-navy-800">
                    {t(formatAdminActivityLabel(activity.action))}
                  </p>
                  <p className="mt-1 text-xs text-navy-400">
                    {formatAdminActivityMeta(activity, { t, locale: intlLocale })}
                  </p>
                </div>
              ));
            })()}
          </div>
        </div>

        <div className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
          <h3 className="font-extrabold text-navy-900">{t('Recent Registrations')}</h3>
          <div className="mt-4 space-y-3">
            {(dashboard?.recent_registrations || []).length === 0 ? (
              <p className="text-sm text-navy-400">{loading ? t('Loading registrations...') : t('No registrations found.')}</p>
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
