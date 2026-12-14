import { useEffect, useMemo, useState } from 'react';
import { Download, Filter, Printer, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  exportOperationalReports,
  getAdminCommunities,
  getOperationalReports,
} from '../services/auth';
import { getDistricts, getStates } from '../services/userFeatures';
import { useLanguage } from '../context/LanguageContext';
import './OperationalReports.css';

const reportTypes = [
  ['citizens', 'Citizen registrations'],
  ['communities', 'Communities'],
  ['memberships', 'Memberships'],
  ['payments', 'Payments'],
  ['issues', 'People’s Voice & suggestions'],
  ['issue_resolution', 'Issue resolution'],
  ['events', 'Events & participation'],
  ['announcements', 'Announcements'],
  ['administrators', 'Admin performance'],
  ['content', 'Leadership & Ideas moderation'],
  ['published_reports', 'Published report records'],
];

export default function OperationalReports({ moderationOnly = false }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [stateId, setStateId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [communityId, setCommunityId] = useState('');
  const [type, setType] = useState(moderationOnly ? 'content' : 'all');
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [communities, setCommunities] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const requestParams = useMemo(() => ({
    ...(dateFrom ? { date_from: dateFrom } : {}),
    ...(dateTo ? { date_to: dateTo } : {}),
    ...(stateId ? { state_id: stateId } : {}),
    ...(districtId ? { district_id: districtId } : {}),
    ...(communityId ? { community_id: communityId } : {}),
    ...(!moderationOnly && type !== 'all' ? { type } : {}),
    ...(moderationOnly ? { type: 'content' } : {}),
  }), [communityId, dateFrom, dateTo, districtId, moderationOnly, stateId, type]);

  useEffect(() => {
    let active = true;
    setError('');
    setLoading(true);
    getOperationalReports(requestParams)
      .then((response) => {
        if (active) setReports(response.data?.data || []);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          navigate('/admin/login', { replace: true });
          return;
        }
        setError(
          requestError.response?.data?.message ||
          Object.values(requestError.response?.data?.errors || {})[0]?.[0] ||
          t('Unable to load operational reports.')
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [navigate, refresh, requestParams]);

  useEffect(() => {
    if (moderationOnly) return undefined;
    let active = true;
    Promise.all([getStates(), getAdminCommunities({ per_page: 100 })])
      .then(([stateResponse, communityResponse]) => {
        if (!active) return;
        setStates(stateResponse.data?.data || []);
        setCommunities(communityResponse.data?.data || []);
      })
      .catch(() => {
        if (active) setError(t('Location filters could not be loaded.'));
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!stateId) {
      setDistricts([]);
      return () => { active = false; };
    }
    getDistricts(stateId)
      .then((response) => {
        if (active) setDistricts(response.data?.data || []);
      })
      .catch(() => {
        if (active) setError(t('District options could not be loaded.'));
      });
    return () => { active = false; };
  }, [stateId]);

  const handleExport = async () => {
    setError('');
    setExporting(true);
    try {
      const response = await exportOperationalReports(requestParams);
      const objectUrl = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = 'jodo-operational-reports.csv';
      anchor.click();
      URL.revokeObjectURL(objectUrl);
    } catch (requestError) {
      if (requestError.response?.status === 401) {
        navigate('/admin/login', { replace: true });
      } else {
        setError(requestError.response?.data?.message || t('Report export failed.'));
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="operational-reports-page">
      <div className="mb-7">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-saffron-700">
          <span>{t('ADMINISTRATION')}</span><span aria-hidden="true">›</span>
          <span>{t(moderationOnly ? 'MODERATION REPORTS' : 'OPERATIONAL REPORTS')}</span>
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl">
          {t(moderationOnly ? 'Content Moderation Reports' : 'Operational Reports')}
        </h2>
        <p className="mt-2 text-sm text-navy-500">
          {t('Live aggregate data from JODO database records, limited to your assigned scope.')}
        </p>
      </div>

      <div className="operational-reports-controls mb-6 grid gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-6">
        <label className="text-xs font-bold text-navy-600">{t('From')}
          <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="input-field mt-1" />
        </label>
        <label className="text-xs font-bold text-navy-600">{t('To')}
          <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="input-field mt-1" />
        </label>
        {!moderationOnly && (
          <>
            <label className="text-xs font-bold text-navy-600">{t('State')}
              <select value={stateId} onChange={(event) => { setStateId(event.target.value); setDistrictId(''); }} className="input-field mt-1">
                <option value="">{t('All assigned states')}</option>
                {states.map((state) => <option key={state.id} value={state.id}>{state.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-navy-600">{t('District')}
              <select value={districtId} onChange={(event) => setDistrictId(event.target.value)} disabled={!stateId} className="input-field mt-1">
                <option value="">{t('All assigned districts')}</option>
                {districts.map((district) => <option key={district.id} value={district.id}>{district.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-navy-600">{t('Community')}
              <select value={communityId} onChange={(event) => setCommunityId(event.target.value)} className="input-field mt-1">
                <option value="">{t('All assigned communities')}</option>
                {communities.map((community) => <option key={community.id} value={community.id}>{community.name}</option>)}
              </select>
            </label>
          </>
        )}
        {!moderationOnly ? (
          <label className="text-xs font-bold text-navy-600">{t('Report category')}
            <select value={type} onChange={(event) => setType(event.target.value)} className="input-field mt-1">
              <option value="all">{t('All categories')}</option>
              {reportTypes.map(([key, label]) => <option key={key} value={key}>{t(label)}</option>)}
            </select>
          </label>
        ) : null}
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-6">
          <button type="button" onClick={() => { setLoading(true); setError(''); setRefresh((current) => current + 1); }} className="inline-flex items-center gap-2 rounded-xl border border-navy-200 px-4 py-2.5 text-sm font-bold text-navy-800">
            <Filter size={16} /> {t('Apply filters')}
          </button>
          <button type="button" onClick={() => void handleExport()} disabled={exporting || loading} className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
            <Download size={16} /> {exporting ? t('Exporting…') : t('Export CSV')}
          </button>
          <button type="button" onClick={() => window.print()} disabled={loading || reports.length === 0} className="inline-flex items-center gap-2 rounded-xl border border-navy-200 px-4 py-2.5 text-sm font-bold text-navy-800 disabled:opacity-60">
            <Printer size={16} /> {t('Print / Save PDF')}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{t(error)}</p>}
      {loading ? (
        <p role="status" className="rounded-2xl border border-navy-100 bg-white p-8 text-center text-sm text-navy-500">{t('Loading reports…')}</p>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-navy-100 bg-white p-8 text-center">
          <RefreshCw className="mx-auto text-navy-300" />
          <p className="mt-3 text-sm text-navy-500">{t('No database records match the selected date and scope.')}</p>
        </div>
      ) : (
        <div className="operational-reports-results grid gap-5 lg:grid-cols-2">
          {reports.map((report) => (
            <article key={report.type} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
              <h3 className="text-lg font-extrabold text-navy-900">{t(report.title)}</h3>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {report.metrics.map((metric) => (
                  <div key={metric.label} className="rounded-xl bg-navy-50 p-3">
                    <dt className="text-xs font-semibold text-navy-500">{t(metric.label)}</dt>
                    <dd className="mt-1 text-2xl font-extrabold text-navy-900">{metric.value}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
