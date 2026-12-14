
import { useState, useEffect } from 'react';
import {
  Modal,
  SearchBar,
  EmptyState,
  ClearFilters,
} from '../components/common/index';
import {
  FileText,
  Calendar,
  Info,
  ArrowRight,
  Sparkles,
  TrendingUp,
  Globe,
  BookOpen,
} from 'lucide-react';
import { getReports } from '../services/userFeatures';
import { useLanguage } from '../context/LanguageContext';

export default function Reports() {
  const { t, intlLocale } = useLanguage();
  const [activeScope, setActiveScope] = useState('All');
  const [selectedReport, setSelectedReport] = useState(null);
  const [search, setSearch] = useState('');
  const [reports, setReports] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getReports({
      per_page: 12,
      page,
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(activeScope !== 'All' ? { scope: activeScope } : {}),
    })
      .then(({ data }) => {
        if (active) {
          setReports(data.data || []);
          setTotal(data.total || 0);
          setLastPage(data.last_page || 1);
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || t('Unable to load reports.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [activeScope, page, search]);

  const scopeColor = (scope) => {
    if (scope?.toLowerCase() === 'national')
      return 'bg-saffron-100 text-saffron-700 border-saffron-200';

    if (scope?.toLowerCase() === 'state')
      return 'bg-navy-100 text-navy-800 border-navy-200';

    return 'bg-growth-100 text-growth-700 border-growth-200';
  };

  const attachedReportCount = reports.filter((report) => report.has_file).length;

  const clearAllFilters = () => {
    setSearch('');
    setActiveScope('All');
    setPage(1);
  };

  const scrollToReports = () => {
    document.getElementById('all-reports')?.scrollIntoView({
      behavior: 'smooth',
    });
  };

  return (
    <div className="min-h-screen bg-warm-50 overflow-hidden">

      {/* ================= HERO SECTION ================= */}
      <section className="relative min-h-[540px] lg:min-h-[600px] flex items-center overflow-hidden bg-navy-950">

        {/* Background Image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
          style={{
            backgroundImage: "url('/images/report/reports-hero.jpg')",
          }}
        />

        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950 via-navy-950/90 to-navy-950/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-navy-950/30" />

        {/* Decorative */}
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full border border-white/10" />
        <div className="absolute -top-12 -right-12 w-72 h-72 rounded-full border border-saffron-400/20" />

        <div className="relative z-10 container-custom px-4 sm:px-6 lg:px-8 py-20 lg:py-24 w-full">

          <div className="max-w-4xl">

            {/* Eyebrow */}
            <div className="inline-flex items-center gap-2 border border-saffron-400/30 bg-saffron-500/10 backdrop-blur-md px-4 py-2 rounded-full mb-6">
              <Sparkles className="w-4 h-4 text-saffron-400" />
              <span className="text-saffron-300 text-xs sm:text-sm font-bold uppercase tracking-[0.2em]">
                {t('Research · Insights · Impact')}
              </span>
            </div>

            {/* Heading */}
            <h1 className="text-4xl sm:text-5xl lg:text-7xl font-extrabold text-white leading-[1.08] tracking-tight">
              {t('Reports &')}
              <span className="block text-saffron-400 mt-2">
                {t('Insights')}
              </span>
            </h1>

            <h2 className="text-xl sm:text-2xl lg:text-3xl text-white/80 font-medium mt-4">
              {t('Reports and Analysis')}
            </h2>

            {/* Description */}
            <p className="text-white/65 text-base sm:text-lg lg:text-xl leading-relaxed mt-6 max-w-2xl">
              {t("Discover the voices, experiences and ideas shaping India's future. Explore community insights, local challenges and reports that bring meaningful change.")}
            </p>

            {/* Buttons */}
            <div className="flex flex-wrap gap-4 mt-9">
              <button
                type="button"
                onClick={scrollToReports}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-saffron-500 hover:bg-saffron-600 text-white font-bold shadow-lg shadow-saffron-900/20 transition-all hover:-translate-y-0.5"
              >
                {t('Explore Reports')}
                <ArrowRight className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={scrollToReports}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 backdrop-blur-sm text-white font-semibold transition-all"
              >
                <BookOpen className="w-5 h-5" />
                {t('View Insights')}
              </button>
            </div>

          </div>

          {/* Hero Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5 max-w-3xl mt-14">

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-md p-4 sm:p-5">
              <FileText className="w-5 h-5 text-saffron-400 mb-3" />
              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {total}
              </p>
              <p className="text-white/50 text-xs sm:text-sm mt-1">
                {t('Total Reports')}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-md p-4 sm:p-5">
              <TrendingUp className="w-5 h-5 text-saffron-400 mb-3" />
              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {reports.length}
              </p>
              <p className="text-white/50 text-xs sm:text-sm mt-1">
                {t('Reports on This Page')}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-md p-4 sm:p-5 col-span-2 sm:col-span-1">
              <Globe className="w-5 h-5 text-saffron-400 mb-3" />
              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {attachedReportCount}
              </p>
              <p className="text-white/50 text-xs sm:text-sm mt-1">
                {t('Files on This Page')}
              </p>
            </div>

          </div>
        </div>

        {/* Bottom decorative line */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-saffron-500 via-saffron-300 to-transparent" />
      </section>

      {/* ================= PUBLICATION NOTICE ================= */}
      <div className="bg-saffron-50 border-b border-saffron-200">
        <div className="container-custom px-4 sm:px-6 lg:px-8 py-3 flex items-start gap-3">
          <Info className="w-5 h-5 text-saffron-600 flex-shrink-0 mt-0.5" />

          <p className="text-sm text-saffron-800 leading-relaxed">
            {t('Only reports marked published by administrators are shown here. PDF files are available for download when an administrator has attached a report document.')}
          </p>
        </div>
      </div>

      {/* ================= REPORTS SECTION ================= */}
      <section id="all-reports" className="section-padding scroll-mt-20">
        <div className="container-custom">

          {/* Section Heading */}
          <div className="mb-9">
            <div className="flex items-center gap-2 text-saffron-600 font-bold text-xs uppercase tracking-[0.2em] mb-3">
              <span className="w-8 h-0.5 bg-saffron-500" />
              {t('Knowledge Hub')}
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-navy-950">
              {t('Explore Reports')}
            </h2>

            <p className="text-navy-500 mt-3 max-w-2xl leading-relaxed">
              {t('Browse reports, research summaries and community insights. Use filters to discover information relevant to your region and interests.')}
            </p>
          </div>

          {/* ================= FILTER PANEL ================= */}
          <div className="rounded-3xl border border-navy-100 bg-white shadow-sm p-4 sm:p-6 lg:p-7 mb-8">

            {/* Search + Scope */}
            <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem]">

              <SearchBar
                value={search}
                onChange={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
                placeholder="Search published reports..."
              />

              <select
                aria-label={t('Filter reports by scope')}
                value={activeScope}
                onChange={(event) => {
                  setActiveScope(event.target.value);
                  setPage(1);
                }}
                className="input-field"
              >
                <option value="All">{t('All scopes')}</option>
                <option value="national">{t('National')}</option>
                <option value="state">{t('State')}</option>
                <option value="district">{t('District')}</option>
              </select>
            </div>
          </div>

          {/* ================= RESULTS HEADER ================= */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">

            <div>
              <p className="text-sm text-navy-500">
                {t(total !== 1 ? 'Showing {count} reports' : 'Showing {count} report', { count: total })}
              </p>

              <p className="text-xs text-navy-400 mt-1">
                {t('Discover knowledge and insights from across communities')}
              </p>
            </div>

            <ClearFilters
              visible={
                Boolean(search) ||
                activeScope !== 'All'
              }
              onClear={clearAllFilters}
            />
          </div>

          {/* ================= REPORT CARDS ================= */}
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
          {loading ? (
            <p className="py-12 text-center text-navy-600">{t('Loading reports...')}</p>
          ) : reports.length === 0 ? (
            <EmptyState
              icon="📄"
              title={t('No reports found')}
              message={t('Try changing your search or filters to see more reports.')}
            />
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6">

              {reports.map((report) => (
                <article
                  key={report.id}
                  className="group relative bg-white rounded-2xl border border-navy-100 overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-navy-900/5 hover:border-saffron-300"
                >

                  {/* Card Accent */}
                  <div className="h-1 w-full bg-gradient-to-r from-saffron-400 via-saffron-500 to-navy-700" />

                  <div className="p-5 sm:p-6 flex flex-col flex-1">

                    {/* Scope */}
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
                      <span
                        className={`inline-flex items-center text-xs font-bold px-3 py-1.5 rounded-full border capitalize ${scopeColor(report.scope)}`}
                      >
                        {t(report.scope ? `${report.scope.charAt(0).toUpperCase()}${report.scope.slice(1)}` : 'National')}
                      </span>
                    </div>

                    {/* Icon */}
                    <div className="w-12 h-12 rounded-xl bg-navy-50 flex items-center justify-center mb-4 group-hover:bg-saffron-50 transition-colors">
                      <FileText className="w-6 h-6 text-navy-600 group-hover:text-saffron-600 transition-colors" />
                    </div>

                    {/* Title */}
                    <h3 className="font-extrabold text-navy-900 text-lg sm:text-xl leading-snug group-hover:text-saffron-600 transition-colors">
                      {report.title}
                    </h3>

                    {/* Date */}
                    <div className="flex items-center gap-1.5 text-sm text-navy-400 mt-3">
                      <Calendar className="w-4 h-4 flex-shrink-0" />

                      {report.published_at && new Date(report.published_at).toLocaleDateString(intlLocale, {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </div>

                    {/* Summary */}
                    <p className="text-sm text-navy-600 leading-relaxed mt-4 line-clamp-4 flex-1">
                      {report.description || t('No description provided.')}
                    </p>

                    {/* Footer */}
                    <div className="pt-4 border-t border-navy-100 flex items-center justify-between gap-3 mt-auto">

                      <span className="badge-navy text-xs inline-flex items-center gap-1.5">
                        <FileText className="w-3 h-3" />
                        {t('Published')}
                      </span>

                      <button
                        type="button"
                        onClick={() => setSelectedReport(report)}
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-saffron-600 hover:text-saffron-700 transition-colors"
                      >
                        {t('Read More')}
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </button>
{report.has_file && report.download_url && (
  <a
    href={report.download_url}
    target="_blank"
    rel="noopener noreferrer"
   className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm font-bold text-navy-950 hover:bg-orange-400 transition-colors"
  >
    <FileText className="h-4 w-4" />
    {t('Download PDF')}
  </a>
)}


                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {!loading && lastPage > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-3" aria-label={t('Public Reports')}>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('Previous')}
              </button>
              <span className="text-sm text-navy-600">{t('Page {page} of {last}', { page, last: lastPage })}</span>
              <button
                type="button"
                disabled={page >= lastPage}
                onClick={() => setPage((current) => current + 1)}
                className="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('Next')}
              </button>
            </nav>
          )}

        </div>
      </section>

      {/* ================= REPORT DETAIL MODAL ================= */}
      <Modal
        isOpen={!!selectedReport}
        onClose={() => setSelectedReport(null)}
        title={selectedReport?.title || ''}
      >
        {selectedReport && (
          <div className="space-y-5">

            {/* Badges */}
            <div className="flex flex-wrap gap-2">
              <span className={`badge capitalize ${scopeColor(selectedReport.scope)}`}>
                {t(selectedReport.scope ? `${selectedReport.scope.charAt(0).toUpperCase()}${selectedReport.scope.slice(1)}` : 'National')}
              </span>
            </div>

            {/* Meta */}
            <div className="flex flex-wrap gap-4 text-sm text-navy-500">

              <span className="flex items-center gap-1.5">
                <Calendar className="w-4 h-4" />

                {selectedReport.published_at && new Date(selectedReport.published_at).toLocaleDateString(intlLocale, {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </span>

            </div>

            {/* Summary */}
            <div>
              <h4 className="font-bold text-navy-900 mb-2">
                {t('Summary')}
              </h4>

              <p className="text-navy-600 leading-relaxed">
                {selectedReport.description || t('No description provided.')}
              </p>
            </div>

            {selectedReport.methodology && (
              <div>
                <h4 className="font-bold text-navy-900 mb-2">{t('Methodology')}</h4>
                <p className="text-navy-600 leading-relaxed">{selectedReport.methodology}</p>
              </div>
            )}

            {selectedReport.data_sources && (
              <div>
                <h4 className="font-bold text-navy-900 mb-2">{t('Data Sources')}</h4>
                <p className="text-navy-600 leading-relaxed">{selectedReport.data_sources}</p>
              </div>
            )}

            {selectedReport.has_file && (
              <p className="rounded-xl bg-navy-50 p-3 text-xs text-navy-600">
                {t('This report has an attached file, but the current public API does not provide file downloads.')}
              </p>
            )}

          </div>
        )}
      </Modal>

    </div>
  );
}
